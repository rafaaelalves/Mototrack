import { readVehicleLogs, saveVehicleLog, deleteVehicleLog } from "../src/db/vehicleLog.ts";
import { readFileSync } from "node:fs";
import { inspectNubankAccountCsv, resolveNubankConflicts } from "../src/domain/nubankCsv.ts";
import { calculateShift, needsReview } from "../src/domain/shifts.ts";
import { loadShifts, saveShift, saveVehicle } from "../src/db/shifts.ts";
import {
  stageNubankRowsCore,
  analyzeSmartBatchCore,
  approveReadyBatchCore,
  createReadyPreview,
} from "../src/db/nubankImportCore.ts";
import { previewBankBatchReversalCore, reverseBankBatchCore } from "../src/db/bankBatchRollback.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase } from "../src/db/migrations.ts";
import { parseBackupFile } from "../src/domain/backupValidation.ts";
import * as core from "../src/db/restoreCore.ts";

function fixture() {
  const startAt = Date.UTC(2026, 5, 1, 15);
  const vehicle = {
    id: "moto",
    name: "Moto",
    consumptionMilli: 30000,
    priceMilli: 6000,
    reserveMilli: 150,
  };
  const shift = {
    id: "turno",
    revision: 1,
    vehicle,
    localDate: "2026-06-01",
    startAt,
    endAt: startAt + 3600000,
    grossCents: 15000,
    distanceMeters: 60000,
    station: "",
    platform: "",
    deliveries: null,
    confirmed: true,
    costs: [{ label: "Pedágio", amountCents: 500, updatedAt: startAt, transactionId: 7 }],
  };
  return {
    version: 5,
    exportedAt: startAt + 7200000,
    bankImportRows: [],
    bankImportRules: [],
    bankImportBatches: [],
    bankImportEvents: [],
    transactions: [
      {
        id: 7,
        title: "Pedágio",
        type: "expense",
        category: "other",
        amountCents: 900,
        dateISO: shift.localDate,
        createdAt: startAt,
        updatedAt: startAt + 1,
        deletedAt: startAt + 2,
        distanceMeters: null,
        notes: null,
      },
    ],
    shiftData: {
      vehicles: [{ ...vehicle, priceMilli: 6500 }],
      shifts: [{ ...shift, revision: 2, grossCents: 14000 }],
      revisions: [shift],
    },
  };
}

test("v5 mantém valores congelados mesmo após alteração e exclusão do lançamento", () => {
  assert.deepEqual(parseBackupFile(fixture()), { ...fixture(), payments: [], vehicleLogs: [] });
});

test("v5 rejeita turno sem dados ou vínculo ausente antes de apagar qualquer registro", async () => {
  for (const modify of [
    (f) => delete f.shiftData,
    (f) => (f.transactions = []),
    (f) =>
      (f.shiftData.revisions[0].costs = [{ ...f.shiftData.revisions[0].costs[0], transactionId: 8 }]),
    (f) => (f.shiftData.shifts[0].grossCents = -1),
  ]) {
    const file = fixture();
    modify(file);
    assert.throws(() => parseBackupFile(file));
    let writes = 0;
    await assert.rejects(
      core.replaceTransactions(
        {
          runAsync: async () => {
            writes++;
          },
        },
        file,
      ),
    );
    assert.equal(writes, 0);
  }
});

async function database(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const db = {
    execAsync: async (stmt) => sql.exec(stmt),
    getFirstAsync: async (stmt, params = []) => sql.prepare(stmt).get(...params) ?? null,
    getAllAsync: async (stmt, params = []) => sql.prepare(stmt).all(...params),
    runAsync: async (stmt, params = []) => {
      const r = sql.prepare(stmt).run(...params);
      return { ...r, lastInsertRowId: r.lastInsertRowid };
    },
    withExclusiveTransactionAsync: (fn) => db.withTransactionAsync(() => fn(db)),
    withTransactionAsync: async (fn) => {
      sql.exec("BEGIN");
      try {
        await fn();
        sql.exec("COMMIT");
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  await migrateDatabase(db);
  return { db, restore: (file) => db.withTransactionAsync(() => core.replaceTransactions(db, file)) };
}

test("SQLite atualiza v5 para v7, restaura revisões e vínculos e reverte falha na gravação", async (t) => {
  const { db, restore } = await database(t);
  const original = { ...fixture(), version: 7, payments: [], vehicleLogs: [] };
  await restore(fixture());
  const copy = JSON.parse(JSON.stringify(await core.readBackup(db)));
  assert.deepEqual({ ...copy, exportedAt: original.exportedAt }, original);
  await restore(copy);
  await db.execAsync(
    "CREATE TRIGGER falha BEFORE INSERT ON shift_links BEGIN SELECT RAISE(ABORT, 'falha sintética'); END;",
  );
  const altered = fixture();
  altered.transactions[0].amountCents = 200;
  await assert.rejects(restore(altered), /falha sintética/);
  assert.deepEqual({ ...(await core.readBackup(db)), exportedAt: original.exportedAt }, original);
  assert.equal((await db.getFirstAsync("SELECT COUNT(*) AS n FROM shift_links")).n, 1);
});

test("SQLite protege perfil isolado contra backup vazio e substitui turnos ao restaurar v1–v4", async (t) => {
  const { db, restore } = await database(t);
  const profile = fixture();
  profile.transactions = [];
  profile.shiftData.shifts = [];
  profile.shiftData.revisions = [];
  await restore(profile);
  await assert.rejects(restore({ version: 1, exportedAt: 100, transactions: [] }), /backup está vazio/);
  assert.deepEqual((await core.readBackup(db)).shiftData, profile.shiftData);
  for (const version of [1, 2, 3, 4]) {
    await restore(fixture());
    const old = { ...fixture(), version };
    delete old.shiftData;
    await restore(old);
    assert.deepEqual((await core.readBackup(db)).shiftData, { vehicles: [], shifts: [], revisions: [] });
  }
});

test("dezembro e turno no mesmo banco: restaurar, reimportar e reverter preserva a margem histórica", async (t) => {
  const { db, restore } = await database(t);
  const csv = readFileSync(new URL("./fixtures/qa-dezembro.csv", import.meta.url), "utf8");
  const rows = resolveNubankConflicts(inspectNubankAccountCsv(csv), ["pair"]);
  const { batchCreatedAt } = await stageNubankRowsCore(db, rows);
  const analysis = await analyzeSmartBatchCore(db, batchCreatedAt);
  assert.equal(analysis.nonAccounting, 2);
  await db.withTransactionAsync(() => approveReadyBatchCore(db, createReadyPreview(analysis)));
  const tx = (await loadShifts(db)).expenses.find((e) => e.amountCents === 500);
  const { vehicle } = fixture().shiftData.revisions[0];
  await saveVehicle(db, vehicle);
  const startAt = Date.UTC(2026, 11, 5, 18);
  const shift = {
    ...fixture().shiftData.revisions[0],
    startAt,
    endAt: startAt + 14400000,
    localDate: "2026-12-05",
    costs: [{ label: tx.title, amountCents: 500, transactionId: tx.id, updatedAt: tx.updatedAt }],
  };
  await saveShift(db, shift, "create");
  const copy = await core.readBackup(db);
  assert.equal(copy.transactions.length, 15);
  await restore(JSON.parse(JSON.stringify(copy)));
  assert.equal((await stageNubankRowsCore(db, rows)).repeated, 17);
  const preview = await previewBankBatchReversalCore(db, batchCreatedAt);
  await db.withTransactionAsync(() => reverseBankBatchCore(db, preview));
  const after = await loadShifts(db);
  assert.equal(needsReview(after.shifts[0], after.expenses), true);
  assert.equal(calculateShift(after.shifts[0]).margin, 12400);
  assert.equal((await core.readBackup(db)).bankImportRows.length, 17);
});

function paidFixture() {
  const file = fixture();
  file.transactions.unshift({
    ...file.transactions[0], id: 8, type: "income", title: "Repasse",
    dateISO: "2026-07-01", amountCents: 20000, category: "delivery", deletedAt: null,
  });
  return {
    ...file, version: 6,
    payments: [{ shiftId: "turno", transactionId: 8, amountCents: 12000 }],
  };
}

test("v6 recusa vínculos inválidos antes da primeira escrita", async () => {
  assert.deepEqual(parseBackupFile(paidFixture()), { ...paidFixture(), vehicleLogs: [] });
  for (const modify of [
    (f) => delete f.payments,
    (f) => f.payments.push({ ...f.payments[0], amountCents: 1 }),
    (f) => (f.payments[0].amountCents = 14001),
    (f) => (f.payments[0].shiftId = "ausente"),
    (f) => (f.transactions[0].amountCents = 11999),
    (f) => (f.transactions[0].category = "salary"),
    (f) => (f.transactions[0].deletedAt = f.exportedAt),
    (f) => (f.payments[0].transactionId = 9),
  ]) {
    const file = paidFixture();
    modify(file);
    let writes = 0;
    await assert.rejects(core.replaceTransactions({ runAsync: async () => writes++ }, file));
    assert.equal(writes, 0);
  }
});

test("SQLite restaura repasse entre meses, reverte falha e limpa vínculos ao voltar à v5", async (t) => {
  const { db, restore } = await database(t);
  const original = { ...paidFixture(), version: 7, vehicleLogs: [] };
  await restore(paidFixture());
  const copy = JSON.parse(JSON.stringify(await core.readBackup(db)));
  assert.deepEqual({ ...copy, exportedAt: original.exportedAt }, original);
  await restore(copy);
  await db.execAsync(
    "CREATE TRIGGER falha BEFORE INSERT ON shift_payments BEGIN SELECT RAISE(ABORT, 'falha sintética'); END;",
  );
  copy.transactions[0].title = "Outro";
  await assert.rejects(restore(copy), /falha sintética/);
  assert.deepEqual({ ...(await core.readBackup(db)), exportedAt: original.exportedAt }, original);
  await restore(fixture());
  assert.deepEqual((await core.readBackup(db)).payments, []);
});

test("v6 mantém a composição do ganho e exige que some o bruto", async (t) => {
  const { db, restore } = await database(t);
  const file = paidFixture();
  file.shiftData.shifts[0].grossBreakdown = { baseCents: 10000, extraCents: 2500, bonusCents: 1500 };
  await restore(file);
  assert.deepEqual((await core.readBackup(db)).shiftData, file.shiftData);
  file.shiftData.shifts[0].grossBreakdown.baseCents += 1;
  assert.throws(() => parseBackupFile(file));
});

const fuel = {
  id: "tanque", vehicleId: "moto", dateISO: "2026-06-01", odometerKm: 1500,
  kind: "fuel", amountCents: 6000, litersMilli: 10000, full: true, restart: false,
};
const service = {
  id: "troca", vehicleId: "moto", dateISO: "2026-06-02", odometerKm: 1520,
  kind: "service", amountCents: 3500, name: "Óleo", intervalKm: 2000, dueDate: "2026-12-02",
};

test("v6 → v7 preserva repasses e histórico sem inferir abastecimentos", async (t) => {
  const { db, restore } = await database(t);
  await restore(paidFixture());
  await db.execAsync("DROP TABLE vehicle_logs; PRAGMA user_version=6;");
  await migrateDatabase(db);
  await migrateDatabase(db);
  const expected = { ...paidFixture(), version: 7, vehicleLogs: [] };
  assert.deepEqual({ ...await core.readBackup(db), exportedAt: expected.exportedAt }, expected);
  assert.equal((await db.getFirstAsync("PRAGMA integrity_check")).integrity_check, "ok");
});

test("diário recusa conflito, duplicata, regressão e veículo ausente sem afetar caixa e turnos", async (t) => {
  const { db, restore } = await database(t);
  await restore(paidFixture());
  await saveVehicleLog(db, fuel);
  await saveVehicleLog(db, service);
  await assert.rejects(saveVehicleLog(db, fuel));
  await assert.rejects(saveVehicleLog(db, { ...fuel, odometerKm: 1521 }, fuel));
  await assert.rejects(saveVehicleLog(db, { ...fuel, vehicleId: "outra" }, fuel));
  const edited = { ...fuel, restart: true };
  await saveVehicleLog(db, edited, fuel);
  await assert.rejects(saveVehicleLog(db, fuel, fuel));
  await assert.rejects(deleteVehicleLog(db, fuel));
  assert.deepEqual(await readVehicleLogs(db), [edited, service]);
  await deleteVehicleLog(db, edited);
  await assert.rejects(saveVehicleLog(db, edited, edited));
  const expected = { ...paidFixture(), version: 7, vehicleLogs: [service] };
  assert.deepEqual({ ...await core.readBackup(db), exportedAt: expected.exportedAt }, expected);
});

test("v7 valida antes de escrever, restaura diário atomicamente e limpa ao voltar à v6", async (t) => {
  const { db, restore } = await database(t);
  const file = { ...paidFixture(), version: 7, vehicleLogs: [fuel, service] };
  for (const invalid of [
    { ...file, vehicleLogs: undefined },
    { ...file, vehicleLogs: [{ ...fuel, vehicleId: "outra" }] },
    { ...file, vehicleLogs: [fuel, fuel] },
    { ...file, payments: undefined },
  ]) {
    let writes = 0;
    await assert.rejects(core.replaceTransactions({ runAsync: async () => writes++ }, invalid));
    assert.equal(writes, 0);
  }
  await restore(file);
  const copy = JSON.parse(JSON.stringify(await core.readBackup(db)));
  await restore(copy);
  await db.execAsync("CREATE TRIGGER falha BEFORE INSERT ON vehicle_logs BEGIN SELECT RAISE(ABORT,'falha'); END;");
  copy.transactions[0].title = "Outro";
  copy.vehicleLogs.pop();
  await assert.rejects(restore(copy), /falha/);
  assert.deepEqual({ ...await core.readBackup(db), exportedAt: file.exportedAt }, file);
  await restore(paidFixture());
  assert.deepEqual(await readVehicleLogs(db), []);
});

test("aceitar consumo do diário altera só o perfil, mantendo turno, repasse e caixa", async (t) => {
  const { db, restore } = await database(t);
  const { analyzeVehicle } = await import("../src/domain/vehicleLog.ts");
  const { applyRate } = await import("../src/ui/shifts/vehicleForm.ts");
  const file = { ...paidFixture(), version: 7, vehicleLogs: [fuel, { ...fuel, id:"tanque2", odometerKm:1820 }] };
  await restore(file);
  const before = await core.readBackup(db);
  const v = before.shiftData.vehicles[0];
  const stats = analyzeVehicle(before.vehicleLogs, v.id);
  assert.equal(stats.consumptionMilli, 32000);
  await saveVehicle(db, applyRate(v, "consumptionMilli", stats.consumptionMilli));
  const after = await core.readBackup(db);
  assert.equal(after.shiftData.vehicles[0].consumptionMilli, 32000);
  assert.deepEqual(after.shiftData.shifts, before.shiftData.shifts);
  assert.deepEqual(after.shiftData.revisions, before.shiftData.revisions);
  assert.deepEqual(after.payments, before.payments);
  assert.deepEqual(after.transactions, before.transactions);
});
