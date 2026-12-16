import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase } from "../src/db/migrations.ts";
import { parseNubankAccountCsv } from "../src/domain/nubankCsv.ts";
import { listImportBatchesCore, listBankImportItemsCore, reviewBankItemCore, stageNubankRowsCore } from "../src/db/nubankImportCore.ts";
import { previewBankBatchReversalCore, reverseBankBatchCore } from "../src/db/bankBatchRollback.ts";
import { saveVehicle, saveShift, deleteShift } from "../src/db/shifts.ts";
import { deleteTransaction, listTransactions, updateTransaction } from "../src/db/transactions.ts";
import { createPaidEntry, loadPayments, setPayment, readPayments } from "../src/db/payments.ts";

const shift = {
  id: "dia", startAt: Date.UTC(2026, 4, 31, 21), endAt: Date.UTC(2026, 5, 1, 1),
  localDate: "2026-05-31", distanceMeters: 60000, grossCents: 8000, platform: "",
  station: "", deliveries: null, costs: [], confirmed: true, revision: 1,
  vehicle: { id: "moto", name: "Moto", consumptionMilli: 30000, priceMilli: 6000, reserveMilli: 150 },
};
const entry = {
  dateISO: "2026-06-05", type: "income", title: "Entrega", amountCents: 20000,
  notes: null, category: "delivery", distanceMeters: null,
};
const payment = { shiftId: shift.id, transactionId: 1, amountCents: 8000 };

async function setup(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const db = {
    execAsync: async (q) => sql.exec(q),
    runAsync: async (q, params = []) => {
      const { changes, lastInsertRowid } = sql.prepare(q).run(...params);
      return { changes, lastInsertRowId: lastInsertRowid };
    },
    getAllAsync: async (q, params = []) => sql.prepare(q).all(...params),
    getFirstAsync: async (q, params = []) => sql.prepare(q).get(...params) ?? null,
    withExclusiveTransactionAsync: async (fn) => {
      sql.exec("BEGIN");
      try {
        await fn(db);
        sql.exec("COMMIT");
      } catch (err) {
        sql.exec("ROLLBACK");
        throw err;
      }
    },
    withTransactionAsync: (fn) => db.withExclusiveTransactionAsync(fn),
  };
  await migrateDatabase(db);
  await saveVehicle(db, shift.vehicle);
  await saveShift(db, shift);
  return db;
}

test("v5 preserva turno e entrada entre meses, sem presumir pagamento", async (t) => {
  const db = await setup(t);
  await db.execAsync(`
    DROP TABLE vehicle_logs; DROP TRIGGER release_shift_payments;
    DROP TABLE shift_payments;
    PRAGMA user_version=5;
    INSERT INTO transactions(id,dateISO,type,amountCents,title,category,createdAt,updatedAt)
      VALUES(1,'2026-06-05','income',20000,'Repasse','delivery',1,1);
  `);
  await migrateDatabase(db);
  await migrateDatabase(db);
  const data = await loadPayments(db);
  assert.deepEqual(data.payments, []);
  assert.equal(data.shifts[0].grossCents, 8000);
  assert.equal(data.receipts[0].amountCents, 20000);
  await saveShift(db, { ...shift, id: "outro", grossCents: 13000 });
  await setPayment(db, payment, 0);
  await assert.rejects(setPayment(db, payment, 0));
  const second = { ...payment, shiftId: "outro", amountCents: 12000 };
  await assert.rejects(setPayment(db, { ...second, amountCents: 12001 }, 0));
  await setPayment(db, second, 0);
  assert.equal((await readPayments(db)).length, 2);
  await assert.rejects(saveShift(db, { ...shift, grossCents: 7999 }));
  await assert.rejects(saveShift(db, { ...shift, endAt: null }));
  await setPayment(db, { ...payment, amountCents: 4000 }, 8000);
  await assert.rejects(setPayment(db, { ...payment, amountCents: 0 }, 8000));
  await setPayment(db, { ...payment, amountCents: 0 }, 4000);
  assert.equal((await readPayments(db)).length, 1);
  await deleteTransaction(db, 1);
  assert.deepEqual(await readPayments(db), []);
});

test("criar entrada e vincular é atômico e respeita saldo parcial", async (t) => {
  const db = await setup(t);
  for (const amountCents of [0, 0.5, 8001]) {
    await assert.rejects(createPaidEntry(db, { ...entry, amountCents }, shift.id));
  }
  await assert.rejects(createPaidEntry(db, { ...entry, amountCents: 10, category: "salary" }, shift.id));
  assert.deepEqual(await listTransactions(db), []);
  const partial = { ...entry, amountCents: 4000 };
  await createPaidEntry(db, partial, shift.id);
  await createPaidEntry(db, partial, shift.id);
  await assert.rejects(createPaidEntry(db, partial, shift.id));
  assert.equal((await readPayments(db)).length, 2);
  await deleteShift(db, shift);
  assert.deepEqual(await readPayments(db), []);
  assert.equal((await listTransactions(db)).length, 2);
});

test("edição do título conserva o vínculo, alteração financeira o desfaz", async (t) => {
  const db = await setup(t);
  for (const change of [{ amountCents: 9 }, { category: null }, { type: "expense" }]) {
    const input = { ...entry, amountCents: 10 };
    const id = await createPaidEntry(db, input, shift.id);
    await updateTransaction(db, id, { ...input, title: "Ajuste" });
    assert.equal((await readPayments(db)).length, 1);
    await updateTransaction(db, id, { ...input, ...change });
    assert.deepEqual(await readPayments(db), []);
  }
});

test("criar turno a partir de entrada só persiste se houver saldo", async (t) => {
  const db = await setup(t);
  const transactionId = await createPaidEntry(db, { ...entry, amountCents: 500 }, shift.id);
  await setPayment(db, { ...payment, transactionId, amountCents: 200 }, 500);
  const other = { ...shift, id: "outro" };
  await assert.rejects(saveShift(db, other, "create", { transactionId, amountCents: 301 }));
  assert.equal((await loadPayments(db)).shifts.length, 1);
  await saveShift(db, other, "create", { transactionId, amountCents: 300 });
  assert.equal((await readPayments(db)).length, 2);
});

test("reversão de lote libera o repasse importado sem tocar na parcela manual", async (t) => {
  const db = await setup(t);
  const rows = parseNubankAccountCsv(
    "Data,Valor,Identificador,Descrição\n" +
    "05/06/2026,50.00,00000001-2222-4222-8222-222222222222,Repasse\n",
  );
  await db.withTransactionAsync(() => stageNubankRowsCore(db, rows));
  const [item] = await listBankImportItemsCore(db);
  await db.withTransactionAsync(() => reviewBankItemCore(db, {
    itemId: item.id, action: "import", category: "delivery",
    applyToSimilar: false, rememberRule: false,
  }));
  const [receipt] = (await loadPayments(db)).receipts;
  await setPayment(db, { shiftId: shift.id, transactionId: receipt.id, amountCents: 5000 }, 0);
  const manualId = await createPaidEntry(db, { ...entry, amountCents: 3000 }, shift.id);
  const [batch] = await listImportBatchesCore(db);
  const preview = await previewBankBatchReversalCore(db, batch.createdAt);
  await db.withTransactionAsync(() => reverseBankBatchCore(db, preview));
  const { payments, receipts } = await loadPayments(db);
  assert.deepEqual(payments, [{ shiftId: shift.id, transactionId: manualId, amountCents: 3000 }]);
  assert.deepEqual(receipts.map(r => r.id), [manualId]);
});

test("o lançamento salva o turno novo e o vínculo juntos ou desfaz tudo", async (t) => {
  const db = await setup(t);
  const novo = { ...shift, id: "novo" };
  await assert.rejects(createPaidEntry(db, entry, { shift: novo, mode: "create" }));
  assert.equal((await listTransactions(db)).length, 0);
  assert.equal((await loadPayments(db)).shifts.length, 1);
  const id = await createPaidEntry(db, { ...entry, amountCents: 8000 }, { shift: novo, mode: "create" });
  await assert.rejects(createPaidEntry(db, { ...entry, amountCents: 8000 }, { shift: novo, mode: "create" }));
  const data = await loadPayments(db);
  assert.equal(data.shifts.length, 2);
  assert.equal(data.receipts.length, 1);
  assert.deepEqual(data.payments, [{ shiftId: "novo", transactionId: id, amountCents: 8000 }]);
});

test("encerrar turno ativo pelo lançamento mantém o histórico e impede nova gravação", async (t) => {
  const db = await setup(t);
  await saveShift(db, { ...shift, id: "ativo", endAt: null, grossCents: null }, "create");
  const close = { shift: { ...shift, id: "ativo" }, mode: "close" };
  const input = { ...entry, amountCents: 8000 };
  await createPaidEntry(db, input, close);
  await assert.rejects(createPaidEntry(db, input, close));
  const data = await loadPayments(db);
  assert.equal(data.shifts.find(s => s.id === "ativo").revision, 2);
  assert.equal(data.receipts.length, 1);
  assert.equal(data.payments[0].shiftId, "ativo");
});
