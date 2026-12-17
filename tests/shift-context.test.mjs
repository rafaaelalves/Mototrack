import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase } from "../src/db/migrations.ts";
import { replaceShiftData, readShiftData } from "../src/db/shifts.ts";
import { calculateShift, parseShiftData } from "../src/domain/shifts.ts";
import { parseBackupFile } from "../src/domain/backupValidation.ts";

const vehicle = {
  id: "v",
  name: "Moto",
  consumptionMilli: 30000,
  priceMilli: 6000,
  reserveMilli: 150,
};
const shift = {
  id: "s",
  vehicle,
  startAt: Date.UTC(2026, 0, 1, 3),
  endAt: Date.UTC(2026, 0, 1, 4),
  localDate: "2026-01-01",
  distanceMeters: 10000,
  grossCents: 3000,
  platform: "",
  station: "",
  deliveries: null,
  costs: [],
  confirmed: true,
  revision: 1,
};
const distanceParts = {
  commuteMeters: 8000,
  emptyMeters: 2000,
  personalMeters: 12000,
};
const context = { ...shift, region: "Centro", localHour: 0, distanceParts };
const data = (s) => ({ vehicles: [vehicle], shifts: [s], revisions: [] });

test("turnos antigos preservam hora, região e trechos desconhecidos", () => {
  assert.deepEqual(parseShiftData(data(shift)), data(shift));
});
test("backup v7 conserva contexto da revisão e do turno sem cobrar km pessoais", async (t) => {
  const shiftData = {
    ...data({
      ...context,
      revision: 2,
      localHour: 23,
      region: "Sul",
      distanceParts: { ...distanceParts, personalMeters: 0 },
    }),
    revisions: [context],
  };
  const file = {
    version: 7,
    exportedAt: shift.endAt,
    transactions: [],
    bankImportRows: [],
    bankImportRules: [],
    bankImportBatches: [],
    bankImportEvents: [],
    payments: [],
    vehicleLogs: [],
    shiftData,
  };
  const restored = parseBackupFile(JSON.parse(JSON.stringify(file)));
  assert.deepEqual(restored.shiftData, shiftData);
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const db = {
    execAsync: async (sql) => sqlite.exec(sql),
    getFirstAsync: async (sql) => sqlite.prepare(sql).get(),
    getAllAsync: async (sql) => sqlite.prepare(sql).all(),
    runAsync: async (sql, args) => sqlite.prepare(sql).run(...args),
    withTransactionAsync: async (fn) => {
      sqlite.exec("BEGIN");
      await fn();
      sqlite.exec("COMMIT");
    },
  };
  await migrateDatabase(db);
  await db.withTransactionAsync(() => replaceShiftData(db, restored.shiftData));
  assert.deepEqual(await readShiftData(db), shiftData);
  assert.deepEqual(
    calculateShift(restored.shiftData.revisions[0]),
    calculateShift(shift),
  );
});
test("rejeita contexto inválido, trechos incompletos ou maiores que os km de trabalho", () => {
  for (const patch of [
    { localHour: -1 },
    { localHour: 24 },
    { localHour: 1.5 },
    { region: 45 },
    { region: "x".repeat(121) },
    { distanceMeters: null },
    { distanceMeters: 9999 },
    { distanceParts: null },
    ...[
      { commuteMeters: -1 },
      { emptyMeters: 1.2 },
      { personalMeters: undefined },
      { personalMeters: -1 },
    ].map((p) => ({ distanceParts: { ...distanceParts, ...p } })),
  ]) {
    assert.throws(
      () => parseShiftData(data({ ...context, ...patch })),
      /turno inválidos/,
    );
  }
});
