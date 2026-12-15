import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrateDatabase, DATABASE_VERSION } from "../src/db/migrations.ts";

/**
 * Adaptador de testes com SQLite real do Node. Simula somente a interface
 * Expo usada por migrations.ts; não substitui um teste no Android.
 */
function makeDatabase(schema = "") {
  const sqlite = new DatabaseSync(":memory:");
  if (schema) sqlite.exec(schema);

  const db = {
    execAsync: async (sql) => { sqlite.exec(sql); },
    getFirstAsync: async (sql) => sqlite.prepare(sql).get() ?? null,
    getAllAsync: async (sql) => sqlite.prepare(sql).all(),
    withTransactionAsync: async (fn) => {
      sqlite.exec("BEGIN TRANSACTION;");
      try {
        await fn();
        sqlite.exec("COMMIT;");
      } catch (error) {
        sqlite.exec("ROLLBACK;");
        throw error;
      }
    },
  };
  return { db, sqlite };
}

const legacy = `
  CREATE TABLE transactions (
    id INTEGER PRIMARY KEY NOT NULL,
    dateISO TEXT NOT NULL,
    type TEXT NOT NULL,
    amountCents INTEGER NOT NULL,
    title TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );
  INSERT INTO transactions
    (id, dateISO, type, amountCents, title, createdAt)
    VALUES (42, '2026-11-15', 'income', 11900, 'Teste fictício', 123456);
`;

test("banco novo cria esquema completo e índices na versão atual", async (t) => {
  const { db, sqlite } = makeDatabase();
  t.after(() => sqlite.close());
  await migrateDatabase(db);
  assert.equal(sqlite.prepare("PRAGMA user_version;").get().user_version, DATABASE_VERSION);
  const cols = sqlite.prepare("PRAGMA table_info(transactions);").all().map((r) => r.name);
  for (const c of ["id","dateISO","type","amountCents","title","createdAt",
    "updatedAt","deletedAt","notes","category","distanceMeters"]) {
    assert.ok(cols.includes(c), `Coluna ausente: ${c}`);
  }
  const index = sqlite.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_transactions_active_date';",
  ).get();
  assert.equal(index.name, "idx_transactions_active_date");
});

test("schema legado recebe colunas sem alterar ID e valor monetário", async (t) => {
  const { db, sqlite } = makeDatabase(legacy);
  t.after(() => sqlite.close());
  await migrateDatabase(db);
  const item = sqlite.prepare("SELECT * FROM transactions WHERE id=42;").get();
  assert.equal(item.amountCents, 11900);
  assert.equal(item.title, "Teste fictício");
  assert.equal(item.updatedAt, 123456);
  assert.equal(item.deletedAt, null);
  assert.equal(item.notes, null);
  assert.equal(item.distanceMeters, null);
  assert.equal(sqlite.prepare("PRAGMA user_version;").get().user_version, 5);
});

test("migração é idempotente e mantém exclusões lógicas", async (t) => {
  const { db, sqlite } = makeDatabase(legacy);
  t.after(() => sqlite.close());
  await migrateDatabase(db);
  sqlite.exec("UPDATE transactions SET deletedAt=9999 WHERE id=42;");
  const before = sqlite.prepare("SELECT * FROM transactions WHERE id=42;").get();
  await migrateDatabase(db);
  const after = sqlite.prepare("SELECT * FROM transactions WHERE id=42;").get();
  assert.deepEqual(after, before);
});

test("versão futura não é sobrescrita nem migrada", async (t) => {
  const { db, sqlite } = makeDatabase("PRAGMA user_version=9;");
  t.after(() => sqlite.close());
  await assert.rejects(() => migrateDatabase(db), /superior à suportada/);
  assert.equal(sqlite.prepare("PRAGMA user_version;").get().user_version, 9);
  assert.equal(sqlite.prepare(
    "SELECT COUNT(*) as n FROM sqlite_master WHERE name='transactions';",
  ).get().n, 0);
});

test("schema legado incompatível não é modificado", async (t) => {
  const { db, sqlite } = makeDatabase(
    "CREATE TABLE transactions (id INTEGER PRIMARY KEY, dateISO TEXT);",
  );
  t.after(() => sqlite.close());
  await assert.rejects(() => migrateDatabase(db), /coluna obrigatória/);
  assert.equal(sqlite.prepare("PRAGMA user_version;").get().user_version, 0);
  const cols = sqlite.prepare("PRAGMA table_info(transactions);").all().map((c) => c.name);
  assert.deepEqual(cols, ["id", "dateISO"]);
});

test("erro ao criar índice reverte ALTER TABLE e versão", async (t) => {
  const { db, sqlite } = makeDatabase(
    legacy + "CREATE TABLE idx_transactions_active_date (id INTEGER);",
  );
  t.after(() => sqlite.close());
  await assert.rejects(() => migrateDatabase(db));
  assert.equal(sqlite.prepare("PRAGMA user_version;").get().user_version, 0);
  const cols = sqlite.prepare("PRAGMA table_info(transactions);").all().map((c) => c.name);
  assert.deepEqual(cols, ["id","dateISO","type","amountCents","title","createdAt"]);
  assert.equal(sqlite.prepare("SELECT amountCents FROM transactions;").get().amountCents, 11900);
});

function applyHistoricalSchema(sqlite, version) {
  sqlite.exec(readFileSync(new URL(`./fixtures/schema-v${version}.sql`, import.meta.url), "utf8"));
}

for (const version of [1, 2, 3]) {
  test(`migra banco histórico v${version} para v5 preservando dados e índices`, async (t) => {
    const { db, sqlite } = makeDatabase();
    t.after(() => sqlite.close());
    applyHistoricalSchema(sqlite, 1);
    sqlite.exec(`
      INSERT INTO transactions VALUES
        (11,'2026-05-02','income',15000,'Entrega',5,6,NULL,'Nota de teste','delivery',23456),
        (12,'2026-05-03','expense',3000,'Compra',7,8,9,NULL,'food',NULL);
    `);
    if (version >= 2) {
      applyHistoricalSchema(sqlite, 2);
      sqlite.exec(`
        INSERT INTO bank_import_rows
          (id,source,sourceId,dateISO,type,amountCents,description,merchantKey,status,category,transactionId,createdAt,updatedAt)
        VALUES
          (21,'nubank-account','teste-0001','2026-05-02','income',15000,'Entrega','PIX_IN:TESTE','imported','delivery',11,40,41),
          (22,'nubank-account','teste-0002','2026-05-03','expense',3000,'Compra','DEBIT:TESTE','pending',NULL,NULL,40,42),
          (23,'nubank-account','teste-0003','2026-05-03','expense',4000,'Fatura','CARD_BILL','transfer',NULL,NULL,40,43),
          (24,'nubank-account','teste-0004','2026-05-04','expense',5000,'Outro','DEBIT:OUTRO','ignored',NULL,NULL,40,44);

        INSERT INTO bank_import_rules VALUES
          (31,'nubank-account','DEBIT:TESTE','expense','import','food',45);
      `);
    }
    if (version === 3) {
      applyHistoricalSchema(sqlite, 3);
      sqlite.exec(`
        UPDATE bank_import_batches SET originalCount=5, cancelledCount=1, lastActivityAt=46 WHERE createdAt=40;
        INSERT INTO bank_import_batch_events VALUES (51,'nubank-account',40,'pending_cancelled',1,46);
      `);
    }
    const tables = ["transactions",
      ...(version >= 2 ? ["bank_import_rows", "bank_import_rules"] : []),
      ...(version === 3 ? ["bank_import_batches", "bank_import_batch_events"] : [])];
    const snapshot = () => tables.map((table) => sqlite.prepare(`SELECT * FROM ${table} ORDER BY 1`).all());
    const before = snapshot();
    assert.equal(sqlite.prepare("PRAGMA user_version").get().user_version, version);
    await migrateDatabase(db);
    if (version >= 2) {
      for (const row of before[1]) row.resolutionReason = null;
      const batch = sqlite.prepare("SELECT * FROM bank_import_batches WHERE createdAt=40").get();
      assert.equal(batch.originalCount, version === 3 ? 5 : 4);
      assert.equal(batch.firstDate, "2026-05-02");
      assert.equal(batch.lastDate, "2026-05-04");
    }
    assert.deepEqual(snapshot(), before);
    assert.equal(sqlite.prepare("PRAGMA user_version").get().user_version, 5);
    assert.equal(sqlite.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
    const indexes = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map(r => r.name);
    for (const name of ["idx_transactions_active_date", "idx_bank_import_pending",
      "idx_bank_import_merchant", "idx_bank_import_events_batch", "idx_bank_import_batch", "idx_bank_import_link"]) {
      assert.ok(indexes.includes(name), name);
    }
    await migrateDatabase(db);
    assert.deepEqual(snapshot(), before);
  });
}
