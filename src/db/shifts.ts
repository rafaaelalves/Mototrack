import type { SQLiteDatabase } from "expo-sqlite";
import { needsReview, parseShiftData } from "../domain/shifts.ts";
import type { Expense, ShiftData, Vehicle, WorkShift } from "../domain/shifts";

import { writePayment } from "./paymentCore.ts";
import type { Payment } from "../domain/payments";

type Reader = Pick<SQLiteDatabase, "getAllAsync">;
type Writer = Pick<SQLiteDatabase, "runAsync">;

export function inTransaction(
  db: SQLiteDatabase,
  task: (tx: SQLiteDatabase) => Promise<void>,
): Promise<void> {
  // O preset Babel do Expo substitui EXPO_OS durante o bundle.
  if (process.env.EXPO_OS === "web")
    return db.withTransactionAsync(() => task(db));
  return db.withExclusiveTransactionAsync(task);
}

export async function readShiftData(db: Reader): Promise<ShiftData> {
  async function read(sql: string) {
    const rows = await db.getAllAsync<{ snapshot: string }>(sql);
    return rows.map((row) => JSON.parse(row.snapshot));
  }
  return parseShiftData({
    vehicles: await read("SELECT snapshot FROM vehicles ORDER BY rowid"),
    shifts: await read(
      "SELECT snapshot FROM work_shifts ORDER BY startAt DESC, id",
    ),
    revisions: await read(
      "SELECT snapshot FROM shift_revisions ORDER BY shiftId, revision",
    ),
  });
}

async function eligibleExpenses(db: Reader): Promise<Expense[]> {
  return db.getAllAsync<Expense>(`
    SELECT id, title, amountCents, updatedAt, dateISO, category FROM transactions
    WHERE type='expense' AND deletedAt IS NULL AND amountCents > 0
      AND (category IS NULL OR category NOT IN ('fuel', 'maintenance'))
    ORDER BY dateISO DESC, id DESC
  `);
}

export async function loadShifts(
  db: SQLiteDatabase,
): Promise<ShiftData & { expenses: Expense[] }> {
  let result!: ShiftData & { expenses: Expense[] };
  await inTransaction(db, async (tx) => {
    result = {
      ...(await readShiftData(tx)),
      expenses: await eligibleExpenses(tx),
    };
  });
  return result;
}

async function writeVehicle(db: Writer, vehicle: Vehicle) {
  await db.runAsync(
    `INSERT INTO vehicles (id, snapshot) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot`,
    [vehicle.id, JSON.stringify(vehicle)],
  );
}

export async function saveVehicle(
  db: SQLiteDatabase,
  vehicle: Vehicle,
): Promise<void> {
  const { vehicles } = parseShiftData({
    vehicles: [vehicle],
    shifts: [],
    revisions: [],
  });
  await inTransaction(db, (tx) => writeVehicle(tx, vehicles[0]));
}

async function writeRevision(db: Writer, shift: WorkShift) {
  await db.runAsync(
    "INSERT INTO shift_revisions (shiftId, revision, snapshot) VALUES (?, ?, ?)",
    [shift.id, shift.revision, JSON.stringify(shift)],
  );
}

async function writeCurrent(db: Writer, shift: WorkShift) {
  await db.runAsync(
    `INSERT INTO work_shifts (id, startAt, snapshot) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET startAt=excluded.startAt, snapshot=excluded.snapshot`,
    [shift.id, shift.startAt, JSON.stringify(shift)],
  );
  for (const cost of shift.costs) {
    if (cost.transactionId !== null) {
      await db.runAsync(
        "INSERT INTO shift_links (transactionId, shiftId) VALUES (?, ?)",
        [cost.transactionId, shift.id],
      );
    }
  }
}

// A restauração já abriu uma transação e limpou as quatro tabelas.
// Não rejeitar gastos pendentes de revisão em cópias de segurança.
export async function replaceShiftData(
  db: Writer,
  data: ShiftData,
): Promise<void> {
  const checked = parseShiftData(data);
  for (const vehicle of checked.vehicles) await writeVehicle(db, vehicle);
  for (const shift of checked.shifts) await writeCurrent(db, shift);
  for (const shift of checked.revisions) await writeRevision(db, shift);
}

const conflict =
  "O turno mudou ou foi excluído. Atualize o histórico e tente novamente.";

export async function saveShift(
  db: SQLiteDatabase,
  shift: WorkShift,
  mode?: "create" | "edit",
  receipt?: Omit<Payment, "shiftId">,
): Promise<void> {
  await inTransaction(db, (tx) => writeShift(tx, shift, mode, receipt));
}

// Reutilizado quando a mesma transação SQLite também cria o recebimento.
export async function writeShift(
  tx: SQLiteDatabase,
  shift: WorkShift,
  mode?: "create" | "edit" | "close",
  receipt?: Omit<Payment, "shiftId">,
): Promise<void> {
  const data = await readShiftData(tx);
  const current = data.shifts.find((s) => s.id === shift.id);
  if (
    (receipt && mode !== "create") ||
    (mode === "close" && (current?.endAt !== null || shift.endAt === null)) ||
    (current && mode === "create") ||
    (!current && mode === "edit") ||
    shift.revision !== (current?.revision ?? 1)
  ) {
    throw new Error(conflict);
  }

  const next = { ...shift, revision: current ? current.revision + 1 : 1 };
  const checked = parseShiftData({
    vehicles: data.vehicles,
    shifts: [next, ...data.shifts.filter((s) => s.id !== shift.id)],
    revisions: current ? [...data.revisions, current] : data.revisions,
  });
  const updated = checked.shifts.find((s) => s.id === shift.id)!;
  if (needsReview(updated, await eligibleExpenses(tx))) {
    throw new Error(
      "Uma despesa mudou ou não está disponível. Revise os gastos do turno.",
    );
  }
  if (current) {
    const totals = await tx.getFirstAsync<{ paid: number }>(
      "SELECT COALESCE(SUM(amountCents), 0) AS paid FROM shift_payments WHERE shiftId=?",
      [shift.id],
    );
    if (
      totals &&
      totals.paid > 0 &&
      (updated.endAt === null || (updated.grossCents ?? 0) < totals.paid)
    ) {
      throw new Error(
        "Revise os repasses antes de reabrir o turno ou reduzir o ganho abaixo do recebido.",
      );
    }
    await writeRevision(tx, current);
    await tx.runAsync("DELETE FROM shift_links WHERE shiftId=?", [shift.id]);
  }
  await writeCurrent(tx, updated);
  if (receipt) {
    await writePayment(
      tx,
      checked.shifts,
      { ...receipt, shiftId: updated.id },
      0,
    );
  }
}

export async function deleteShift(
  db: SQLiteDatabase,
  shift: WorkShift,
): Promise<void> {
  await inTransaction(db, async (tx) => {
    const current = await tx.getFirstAsync<{ snapshot: string }>(
      "SELECT snapshot FROM work_shifts WHERE id=?",
      [shift.id],
    );
    if (!current || JSON.parse(current.snapshot).revision !== shift.revision) {
      throw new Error(conflict);
    }
    await tx.runAsync("DELETE FROM shift_links WHERE shiftId=?", [shift.id]);
    await tx.runAsync("DELETE FROM shift_payments WHERE shiftId=?", [shift.id]);
    await tx.runAsync("DELETE FROM shift_revisions WHERE shiftId=?", [
      shift.id,
    ]);
    await tx.runAsync("DELETE FROM work_shifts WHERE id=?", [shift.id]);
  });
}
