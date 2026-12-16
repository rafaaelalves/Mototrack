import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase } from "../src/db/migrations.ts";
import {
  loadShifts,
  saveShift,
  saveVehicle,
  deleteShift,
  readShiftData,
  replaceShiftData,
} from "../src/db/shifts.ts";

const vehicle = {
  id: "moto",
  name: "Moto",
  consumptionMilli: 30000,
  priceMilli: 6000,
  reserveMilli: 150,
};
const toll = { label: "Pedágio", amountCents: 500, transactionId: 42, updatedAt: 10 };
const shift = {
  id: "dia",
  vehicle,
  startAt: Date.UTC(2026, 4, 31, 21),
  endAt: Date.UTC(2026, 5, 1, 1),
  localDate: "2026-05-31",
  distanceMeters: 60000,
  grossCents: 15000,
  platform: "",
  station: "",
  deliveries: null,
  costs: [toll],
  confirmed: true,
  revision: 1,
};

async function setup(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const db = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, args = []) => sqlite.prepare(sql).run(...args),
    getAllAsync: async (sql, ...args) => sqlite.prepare(sql).all(...args),
    getFirstAsync: async (sql, args = []) => sqlite.prepare(sql).get(...args) ?? null,
    withExclusiveTransactionAsync: async (fn) => {
      sqlite.exec("BEGIN");
      try {
        await fn(db);
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
    withTransactionAsync: (fn) => db.withExclusiveTransactionAsync(fn),
  };
  await migrateDatabase(db);
  sqlite.exec(`
    INSERT INTO transactions(id,dateISO,type,amountCents,title,category,createdAt,updatedAt) VALUES
      (42,'2026-05-31','expense',500,'Pedágio',NULL,1,10),
      (43,'2026-05-31','expense',500,'Posto','fuel',1,10),
      (44,'2026-05-31','expense',500,'Oficina','maintenance',1,10),
      (45,'2026-05-31','income',500,'Repasse','delivery',1,10);
  `);
  return db;
}

test("migração v4 preserva o extrato e origens sem fabricar turnos", async (t) => {
  const db = await setup(t);
  await db.execAsync(`
    DROP TABLE vehicle_logs; DROP TRIGGER release_shift_payments; DROP TABLE shift_payments; DROP TABLE shift_links;
    DROP TABLE shift_revisions;
    DROP TABLE work_shifts;
    DROP TABLE vehicles;
    PRAGMA user_version=4;
    INSERT INTO bank_import_rows
      (source,sourceId,dateISO,type,amountCents,description,merchantKey,status,transactionId,resolutionReason,createdAt,updatedAt)
      VALUES ('nubank-account','abc','2026-05-31','expense',500,'Pedágio','PEDAGIO','merged',42,'manual',1,10);
    INSERT INTO bank_import_batches VALUES (1,'nubank-account','2026-05-31','2026-05-31',1,0,10);
  `);
  const snapshot = () =>
    Promise.all(
      ["transactions", "bank_import_rows", "bank_import_batches"].map((table) =>
        db.getAllAsync("SELECT * FROM " + table),
      ),
    );
  const before = await snapshot();
  await migrateDatabase(db);
  await migrateDatabase(db);
  assert.equal((await db.getFirstAsync("PRAGMA user_version")).user_version, 7);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await readShiftData(db), { vehicles: [], shifts: [], revisions: [] });
});

test("turno congela taxas, mantém revisões e impede reaproveitar vínculo ativo", async (t) => {
  const db = await setup(t);
  const before = await db.getAllAsync("SELECT * FROM transactions");
  await saveVehicle(db, vehicle);
  await saveShift(db, shift);
  const changed = { ...vehicle, priceMilli: 7200 };
  await saveVehicle(db, changed);
  const second = { ...shift, id: "outro" };
  await assert.rejects(saveShift(db, second));
  assert.deepEqual(await readShiftData(db), { vehicles: [changed], shifts: [shift], revisions: [] });
  await saveShift(db, { ...shift, costs: [] });
  await assert.rejects(saveShift(db, shift));
  await assert.rejects(deleteShift(db, shift));
  await saveShift(db, second);
  assert.deepEqual((await readShiftData(db)).revisions, [shift]);
  await deleteShift(db, { ...shift, revision: 2 });
  await deleteShift(db, second);
  assert.deepEqual(await readShiftData(db), { vehicles: [changed], shifts: [], revisions: [] });
  assert.deepEqual(await db.getAllAsync("SELECT * FROM transactions"), before);
});

test("gravação recusa despesa inelegível ou divergente e preserva memória após exclusão", async (t) => {
  const db = await setup(t);
  await saveVehicle(db, vehicle);
  assert.deepEqual(
    (await loadShifts(db)).expenses.map((e) => e.id),
    [42],
  );
  for (const change of [
    { transactionId: 43 },
    { transactionId: 44 },
    { transactionId: 45 },
    { amountCents: 499 },
    { updatedAt: 11 },
    { label: "Outro" },
  ]) {
    await assert.rejects(saveShift(db, { ...shift, costs: [{ ...toll, ...change }] }));
  }
  await saveShift(db, shift);
  await db.execAsync("UPDATE transactions SET deletedAt=12 WHERE id=42");
  await assert.rejects(saveShift(db, shift));
  assert.deepEqual((await loadShifts(db)).expenses, []);
  const data = await readShiftData(db);
  assert.deepEqual(data.shifts, [shift]);
  await deleteShift(db, shift);
  await db.execAsync("DELETE FROM vehicles");
  await db.withExclusiveTransactionAsync((tx) => replaceShiftData(tx, data));
  assert.deepEqual(await readShiftData(db), data);
});

test("falha ao regravar vínculo desfaz revisão e correção", async (t) => {
  const db = await setup(t);
  await saveVehicle(db, vehicle);
  await saveShift(db, shift);
  await db.execAsync(
    "CREATE TRIGGER falha BEFORE INSERT ON shift_links BEGIN SELECT RAISE(ABORT,'falha'); END",
  );
  await assert.rejects(saveShift(db, { ...shift, grossCents: 0 }), /falha/);
  assert.deepEqual(await readShiftData(db), { vehicles: [vehicle], shifts: [shift], revisions: [] });
  assert.equal((await db.getAllAsync("SELECT * FROM shift_links")).length, 1);
});

test("uma única abertura por vez e formulários antigos não recriam o turno excluído", async (t) => {
  const db = await setup(t);
  await saveVehicle(db, vehicle);
  const running = {
    ...shift,
    costs: [],
    endAt: null,
    grossCents: null,
    distanceMeters: null,
    confirmed: false,
  };
  await saveShift(db, running, "create");
  await assert.rejects(saveShift(db, running, "create"));
  await assert.rejects(saveShift(db, { ...running, id: "outro" }, "create"));
  await deleteShift(db, running);
  await assert.rejects(saveShift(db, shift, "edit"));
  assert.deepEqual(await readShiftData(db), { vehicles: [vehicle], shifts: [], revisions: [] });
});

test("web usa transação padrão e desfaz gravação interrompida", async (t) => {
  const db = await setup(t);
  const old = process.env.EXPO_OS;
  t.after(() => {
    if (old === undefined) delete process.env.EXPO_OS;
    else process.env.EXPO_OS = old;
  });
  process.env.EXPO_OS = "web";
  const atomic = db.withExclusiveTransactionAsync;
  db.withTransactionAsync = (fn) => atomic(fn);
  db.withExclusiveTransactionAsync = async () => {
    throw new Error("indisponível na web");
  };
  await saveVehicle(db, vehicle);
  await db.execAsync(
    "CREATE TRIGGER falha BEFORE INSERT ON shift_links BEGIN SELECT RAISE(ABORT,'falha'); END",
  );
  await assert.rejects(saveShift(db, shift), /falha/);
  assert.deepEqual((await loadShifts(db)).shifts, []);
});
