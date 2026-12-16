import { readLogSnapshots, insertVehicleLog } from "./vehicleLog.ts";
import type { SQLiteDatabase } from "expo-sqlite";
import {
  parseBackupFile, type BackupFile,
  type BankImportBackupRow, type BankImportRuleBackup,
  type BankImportBatchBackup, type BankImportEventBackup,
} from "../domain/backupValidation.ts";
import type { Transaction } from "../domain/transaction";
import { readPayments } from "./payments.ts";
import { readShiftData, replaceShiftData } from "./shifts.ts";

// Inclui lançamentos excluídos logicamente para preservar o banco completo.
export async function readBackup(db: SQLiteDatabase): Promise<BackupFile> {
  const rows = await db.getAllAsync<Transaction>(
    `SELECT * FROM transactions ORDER BY dateISO DESC, createdAt DESC;`,
  );

  const bankImportRows = await db.getAllAsync<BankImportBackupRow>(
    "SELECT * FROM bank_import_rows ORDER BY id;",
  );
  const bankImportRules = await db.getAllAsync<BankImportRuleBackup>(
    "SELECT * FROM bank_import_rules ORDER BY id;",
  );

  const bankImportBatches = await db.getAllAsync<BankImportBatchBackup>(
    "SELECT * FROM bank_import_batches ORDER BY createdAt;",
  );
  const bankImportEvents = await db.getAllAsync<BankImportEventBackup>(
    "SELECT * FROM bank_import_batch_events ORDER BY id;",
  );

  return parseBackupFile({
    version: 7,
    vehicleLogs: await readLogSnapshots(db),
    payments: await readPayments(db),
    shiftData: await readShiftData(db),
    exportedAt: Date.now(),
    transactions: rows,
    bankImportRows,
    bankImportRules,
    bankImportBatches,
    bankImportEvents,
  });
}

/**
 * Núcleo SQL da restauração, independente da interface.
 * A transação é responsabilidade do chamador (applyBackup).
 * Separar este núcleo permite testar a substituição real com SQLite no Node.
 */
export type RestoreConnection = Pick<SQLiteDatabase, "getFirstAsync" | "runAsync">;

const INSERT_TRANSACTION = `
  INSERT INTO transactions (
    id, dateISO, type, amountCents, title, createdAt, updatedAt,
    deletedAt, notes, category, distanceMeters
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
`;


const INSERT_BANK_ROW =
  "INSERT INTO bank_import_rows (" +
  "id, source, sourceId, dateISO, type, amountCents, description, merchantKey, " +
  "suggestedCategory, suggestedAction, status, category, transactionId, createdAt, updatedAt, resolutionReason) " +
  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";

const INSERT_BANK_RULE =
  "INSERT INTO bank_import_rules (" +
  "id, source, merchantKey, type, action, category, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?);";


const INSERT_BANK_BATCH =
  "INSERT INTO bank_import_batches " +
  "(createdAt, source, firstDate, lastDate, originalCount, cancelledCount, lastActivityAt) " +
  "VALUES (?, ?, ?, ?, ?, ?, ?);";
const INSERT_BANK_EVENT =
  "INSERT INTO bank_import_batch_events " +
  "(id, source, batchCreatedAt, action, affectedCount, occurredAt) " +
  "VALUES (?, ?, ?, ?, ?, ?);";

export async function assertCanReplaceBackup(
  connection: RestoreConnection,
  data: BackupFile,
): Promise<void> {
  if (data.transactions.length || data.bankImportRows.length || data.bankImportRules.length ||
      data.bankImportBatches.length || data.bankImportEvents.length ||
      data.shiftData.vehicles.length || data.shiftData.shifts.length) return;

  const existing = await connection.getFirstAsync<{ occupied: number }>(`
    SELECT EXISTS(SELECT 1 FROM transactions)
      OR EXISTS(SELECT 1 FROM bank_import_rows)
      OR EXISTS(SELECT 1 FROM bank_import_rules)
      OR EXISTS(SELECT 1 FROM bank_import_batches)
      OR EXISTS(SELECT 1 FROM bank_import_batch_events)
      OR EXISTS(SELECT 1 FROM vehicle_logs)
      OR EXISTS(SELECT 1 FROM vehicles)
      OR EXISTS(SELECT 1 FROM work_shifts)
      OR EXISTS(SELECT 1 FROM shift_revisions)
      OR EXISTS(SELECT 1 FROM shift_payments)
      OR EXISTS(SELECT 1 FROM shift_links) AS occupied;
  `);
  if (existing?.occupied) {
    throw new Error("O backup está vazio e não pode substituir um banco com dados.");
  }
}

export async function replaceTransactions(
  connection: RestoreConnection,
  input: unknown,
): Promise<void> {
  const data = parseBackupFile(input);
  await assertCanReplaceBackup(connection, data);

  await connection.runAsync("DELETE FROM shift_payments;");
  await connection.runAsync("DELETE FROM shift_links;");
  await connection.runAsync("DELETE FROM shift_revisions;");
  await connection.runAsync("DELETE FROM work_shifts;");
  await connection.runAsync("DELETE FROM vehicle_logs;");
  await connection.runAsync("DELETE FROM vehicles;");
  // As tabelas de estágio referenciam os IDs das transações.
  await connection.runAsync("DELETE FROM bank_import_batch_events;");
  await connection.runAsync("DELETE FROM bank_import_batches;");
  await connection.runAsync("DELETE FROM bank_import_rows;");
  await connection.runAsync("DELETE FROM bank_import_rules;");
  await connection.runAsync("DELETE FROM transactions;");
  for (const t of data.transactions) {
    await connection.runAsync(INSERT_TRANSACTION, [
      t.id,
      t.dateISO,
      t.type,
      t.amountCents,
      t.title,
      t.createdAt,
      t.updatedAt,
      t.deletedAt,
      t.notes,
      t.category,
      t.distanceMeters,
    ]);
  }
  for (const row of data.bankImportRows) {
    await connection.runAsync(INSERT_BANK_ROW, [
      row.id, row.source, row.sourceId, row.dateISO, row.type,
      row.amountCents, row.description, row.merchantKey,
      row.suggestedCategory, row.suggestedAction, row.status,
      row.category, row.transactionId, row.createdAt, row.updatedAt, row.resolutionReason,
    ]);
  }
  for (const rule of data.bankImportRules) {
    await connection.runAsync(INSERT_BANK_RULE, [
      rule.id, rule.source, rule.merchantKey, rule.type, rule.action,
      rule.category, rule.updatedAt,
    ]);
  }
  if (data.version >= 3) {
    for (const batch of data.bankImportBatches) {
      await connection.runAsync(INSERT_BANK_BATCH, [
        batch.createdAt, batch.source, batch.firstDate, batch.lastDate,
        batch.originalCount, batch.cancelledCount, batch.lastActivityAt,
      ]);
    }
    for (const event of data.bankImportEvents) {
      await connection.runAsync(INSERT_BANK_EVENT, [
        event.id, event.source, event.batchCreatedAt, event.action,
        event.affectedCount, event.occurredAt,
      ]);
    }
  } else {
    // V2 possui a fila, mas ainda não tem lotes nem histórico separado.
    await connection.runAsync(
      "INSERT INTO bank_import_batches (" +
      "createdAt, source, firstDate, lastDate, originalCount, cancelledCount, lastActivityAt) " +
      "SELECT createdAt, MIN(source), MIN(dateISO), MAX(dateISO), COUNT(*), 0, MAX(updatedAt) " +
      "FROM bank_import_rows GROUP BY createdAt;"
    );
  }
  await replaceShiftData(connection, data.shiftData);
  for (const log of data.vehicleLogs) await insertVehicleLog(connection, log);
  for (const payment of data.payments) {
    await connection.runAsync(
      "INSERT INTO shift_payments (shiftId, transactionId, amountCents) VALUES (?, ?, ?);",
      [payment.shiftId, payment.transactionId, payment.amountCents],
    );
  }
}
