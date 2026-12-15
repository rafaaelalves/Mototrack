import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { parseBackupFile } from "../src/domain/backupValidation.ts";
import { replaceTransactions } from "../src/db/restoreCore.ts";
import { previewBankBatchReversalCore } from "../src/db/bankBatchRollback.ts";
import { migrateDatabase } from "../src/db/migrations.ts";
import { parseNubankAccountCsv, inspectNubankAccountCsv, resolveNubankConflicts } from "../src/domain/nubankCsv.ts";
import {
  analyzeSmartBatchCore, stageNubankRowsCore, listBankImportItemsCore, countPendingCore,
  reviewBankItemCore, undoBankReviewCore, getPendingCategoryGroupCore,
  categorizePendingGroupCore, rememberCategoryGroupCore,
  getExistingTransactionMatchesCore, listMergedBankRowsCore, listExcludedBankRowsCore,
} from "../src/db/nubankImportCore.ts";

const uuid = (n) => String(n).padStart(8, "0") + "-1111-4111-8111-111111111111";
const header = "Data,Valor,Identificador,Descrição\n";
const debit = (id, amount, label, date = "01/11/2026") =>
  date + ",-" + amount + "," + uuid(id) + ",Compra no débito - " + label + "\n";
const pix = (id, amount, label) =>
  "01/11/2026," + amount + "," + uuid(id) + ",Transferência recebida pelo Pix - " + label + " - BANCO FICTÍCIO\n";

async function atomic(sqlite, run) {
  sqlite.exec("BEGIN;");
  try { const result = await run(); sqlite.exec("COMMIT;"); return result; }
  catch (error) { sqlite.exec("ROLLBACK;"); throw error; }
}
function setup(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const db = {
    execAsync: async (sql) => { sqlite.exec(sql); },
    getFirstAsync: async (sql, values = []) => sqlite.prepare(sql).get(...values) ?? null,
    getAllAsync: async (sql, values = []) => sqlite.prepare(sql).all(...values),
    runAsync: async (sql, values = []) => {
      const r = sqlite.prepare(sql).run(...values);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    withTransactionAsync: async (fn) => atomic(sqlite, fn),
  };
  return { sqlite, db };
}
const countActive = (sqlite) =>
  sqlite.prepare("SELECT COUNT(*) AS n FROM transactions WHERE deletedAt IS NULL;").get().n;

test("importar arquivo deixa lançamentos pendentes, sem mudar o dashboard", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const rows = parseNubankAccountCsv(header + debit(1,"25.10","OXXO") + pix(2,"119.00","EMPRESA FICTÍCIA"));
  const first = await atomic(sqlite, () => stageNubankRowsCore(db,rows));
  assert.equal(first.created, 2);
  assert.equal(first.repeated, 0);
  assert.equal(countActive(sqlite), 0);
  assert.equal(await countPendingCore(db), 2);
  const second = await atomic(sqlite, () => stageNubankRowsCore(db, rows));
  assert.equal(second.created, 0);
  assert.equal(second.repeated, 2);
  assert.equal(await countPendingCore(db), 2);
});

test("repetir UUID com valor diferente interrompe arquivo e reverte tudo", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  await atomic(sqlite, () => stageNubankRowsCore(db,parseNubankAccountCsv(header + debit(1,"25.10","OXXO"))));
  const changed = parseNubankAccountCsv(header +
    debit(3,"99.90","LOJA FICTÍCIA") + debit(1,"27.10","OXXO"));
  await assert.rejects(
    () => atomic(sqlite, () => stageNubankRowsCore(db, changed)),
    /Conflito/,
  );
  assert.equal(await countPendingCore(db), 1);
});

test("revisão aplica a mesma decisão somente ao estabelecimento exato", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const rows = parseNubankAccountCsv(header + debit(1,"20.00","OXXO") +
    debit(2,"15.00","OXXO") + debit(3,"15.00","OUTRA LOJA"));
  await atomic(sqlite, () => stageNubankRowsCore(db,rows));
  const item = (await listBankImportItemsCore(db)).find(x=>x.description.includes("OXXO"));
  const result = await atomic(sqlite, () => reviewBankItemCore(db, {
    itemId:item.id, action:"import", category:"food", applyToSimilar:true, rememberRule:true,
  }));
  assert.equal(result.reviewed,2);
  assert.equal(result.rowIds.length,2);
  assert.equal(countActive(sqlite),2);
  assert.equal(await countPendingCore(db),1);
  const pending = await listBankImportItemsCore(db);
  assert.match(pending[0].description,/OUTRA LOJA/);

  const other = parseNubankAccountCsv(header + debit(4,"30.00","OXXO"));
  await atomic(sqlite,()=>stageNubankRowsCore(db,other));
  const suggested = (await listBankImportItemsCore(db)).find(x=>x.sourceId===uuid(4));
  assert.equal(suggested.ruleAction,"import");
  assert.equal(suggested.ruleCategory,"food");
  // regra sugere, mas NÃO lança automaticamente
  assert.equal(countActive(sqlite),2);
});

test("não converte Pix recebido automaticamente em delivery ou salário", async (t) => {
  const { sqlite,db }=setup(t);
  await migrateDatabase(db);
  await atomic(sqlite,()=>stageNubankRowsCore(db,parseNubankAccountCsv(header+pix(1,"119.00","FICTÍCIA"))));
  const item=(await listBankImportItemsCore(db))[0];
  assert.equal(item.suggestedCategory,null);
  await assert.rejects(
    ()=>atomic(sqlite,()=>reviewBankItemCore(db, {
      itemId:item.id,action:"import",category:null,applyToSimilar:false,rememberRule:false,
    })), /Escolha uma categoria/,
  );
  assert.equal(await countPendingCore(db),1);
  assert.equal(countActive(sqlite),0);
});

test("transferência e ignorado não viram despesa ou receita", async (t) => {
  const { sqlite, db }=setup(t);
  await migrateDatabase(db);
  await atomic(sqlite,()=>stageNubankRowsCore(db,parseNubankAccountCsv(header +
    "01/11/2026,-200.00,"+uuid(1)+",Pagamento de fatura\n"+
    debit(2,"30.00","TESTE"))));
  for(const [row,action] of (await listBankImportItemsCore(db)).map(x=>[x,x.merchantKey==="CARD_BILL"?"transfer":"ignore"])) {
    await atomic(sqlite,()=>reviewBankItemCore(db,{
      itemId:row.id, action,category:null,applyToSimilar:false,rememberRule:false,
    }));
  }
  assert.equal(countActive(sqlite),0);
  assert.equal(await countPendingCore(db),0);
});

test("revisão pode ser desfeita sem hard delete e restaurar pendência", async (t) => {
  const { sqlite, db }=setup(t);
  await migrateDatabase(db);
  await atomic(sqlite,()=>stageNubankRowsCore(db,parseNubankAccountCsv(header + debit(1,"33.00","OXXO"))));
  const item=(await listBankImportItemsCore(db))[0];
  const res=await atomic(sqlite,()=>reviewBankItemCore(db,{
    itemId:item.id,action:"import",category:"food",applyToSimilar:false,rememberRule:false,
  }));
  assert.equal(countActive(sqlite),1);
  await atomic(sqlite,()=>undoBankReviewCore(db,res.rowIds[0]));
  assert.equal(countActive(sqlite),0);
  assert.equal(await countPendingCore(db),1);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM transactions;").get().n,1);
});

test("após edição manual não desfaz uma importação apagando alterações do usuário", async (t) => {
  const {sqlite,db}=setup(t);
  await migrateDatabase(db);
  await atomic(sqlite,()=>stageNubankRowsCore(db,parseNubankAccountCsv(header + debit(1,"33.00","OXXO"))));
  const item=(await listBankImportItemsCore(db))[0];
  const res=await atomic(sqlite,()=>reviewBankItemCore(db,{
    itemId:item.id,action:"import",category:"food",applyToSimilar:false,rememberRule:false,
  }));
  sqlite.exec("UPDATE transactions SET updatedAt = createdAt + 100 WHERE id=1;");
  await assert.rejects(
    ()=>atomic(sqlite,()=>undoBankReviewCore(db,res.rowIds[0])),
    /editado depois/,
  );
  assert.equal(countActive(sqlite),1);
});

test("backup v1 pode recuperar ID de importação pela nota sem duplicar receitas", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const sample = parseNubankAccountCsv(header + pix(5, "119.00", "FICTÍCIA"));
  await atomic(sqlite, () => stageNubankRowsCore(db, sample));
  const pending = (await listBankImportItemsCore(db))[0];
  await atomic(sqlite, () => reviewBankItemCore(db, {
    itemId: pending.id, action: "import", category: "delivery",
    applyToSimilar: false, rememberRule: false,
  }));
  assert.equal(countActive(sqlite), 1);
  const note = sqlite.prepare("SELECT notes FROM transactions;").get().notes;
  assert.equal(note, "mototrack:nubank-account:" + uuid(5));

  // Simula versão v1 do backup: transações preservadas, fila de importação ausente.
  sqlite.exec("DELETE FROM bank_import_rows;");
  const stage = await atomic(sqlite, () => stageNubankRowsCore(db, sample));
  assert.equal(stage.created, 0);
  assert.equal(stage.repeated, 1);
  assert.equal(await countPendingCore(db), 0);
  assert.equal(countActive(sqlite), 1);
});

function backupV4(sqlite) {
  const tables = {
    transactions: "transactions",
    bankImportRows: "bank_import_rows",
    bankImportRules: "bank_import_rules",
    bankImportBatches: "bank_import_batches",
    bankImportEvents: "bank_import_batch_events",
  };
  return parseBackupFile({
    version: 4,
    exportedAt: Date.now(),
    ...Object.fromEntries(Object.entries(tables).map(([key, table]) =>
      [key, sqlite.prepare(`SELECT * FROM ${table} ORDER BY 1`).all()])),
  });
}

for (const mixed of [false, true]) {
  test(`backup v1, reimportação ${mixed ? "mista" : "só recuperadas"} e restauração v4`, async (t) => {
    const { sqlite, db } = setup(t);
    await migrateDatabase(db);
    const [legacy] = parseNubankAccountCsv(header + debit(1, "33.00", "LOJA"));
    const transaction = {
      id: 14, dateISO: legacy.dateISO, type: "expense", title: legacy.description,
      amountCents: 3300, createdAt: 1, category: "food",
      notes: "mototrack:nubank-account:" + legacy.sourceId,
    };
    await atomic(sqlite, () => replaceTransactions(db, parseBackupFile({
      version: 1, exportedAt: 1, transactions: [transaction],
    })));
    const sample = parseNubankAccountCsv(header + debit(1, "33.00", "LOJA") +
      (mixed ? debit(2, "8.00", "PADARIA", "03/11/2026") : ""));
    const result = await atomic(sqlite, () => stageNubankRowsCore(db, sample));
    assert.equal(result.created, Number(mixed));
    assert.equal(result.repeated, 1);
    const backup = backupV4(sqlite);
    const [batch] = backup.bankImportBatches;
    assert.equal(batch.originalCount, sample.length);
    assert.equal(batch.firstDate, legacy.dateISO);
    assert.equal(batch.lastDate, sample.at(-1).dateISO);
    await atomic(sqlite, () => replaceTransactions(db, backup));
    assert.deepEqual(backupV4(sqlite).transactions, backup.transactions);
    const again = await atomic(sqlite, () => stageNubankRowsCore(db, sample));
    assert.equal(again.created, 0);
    assert.equal(again.repeated, sample.length);
  });
}

test("marcador legado com valor diferente aborta o extrato sem escrita parcial", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  sqlite.prepare("INSERT INTO transactions VALUES (1,'2026-11-01','expense',3500,'Teste',1,1,NULL,?,'food',NULL)").run(
    "mototrack:nubank-account:" + uuid(1),
  );
  const sample = parseNubankAccountCsv(header +
    debit(2, "8.00", "PADARIA") + debit(1, "33.00", "LOJA"));
  await assert.rejects(() => atomic(sqlite, () => stageNubankRowsCore(db, sample)), /origem.*inconclusiva/i);
  assert.equal(backupV4(sqlite).bankImportRows.length, 0);
  assert.equal(countActive(sqlite), 1);
});

test("inicialização repara lote ausente ou incompleto sem editar as transações", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const first = parseNubankAccountCsv(header + debit(1, "33.00", "LOJA"));
  const second = parseNubankAccountCsv(header + debit(2, "8.00", "PADARIA", "03/11/2026"));
  await atomic(sqlite, () => stageNubankRowsCore(db, first));
  await atomic(sqlite, () => stageNubankRowsCore(db, second));
  sqlite.exec("DELETE FROM bank_import_batches WHERE createdAt=(SELECT MIN(createdAt) FROM bank_import_rows)");
  sqlite.exec("UPDATE bank_import_batches SET originalCount=0, firstDate='2026-11-04'");
  await migrateDatabase(db);
  const after = backupV4(sqlite);
  assert.deepEqual(after.bankImportBatches.map(({ originalCount, firstDate }) =>
    [originalCount, firstDate]), [[1, "2026-11-01"], [1, "2026-11-03"]]);
  await migrateDatabase(db);
  assert.deepEqual(backupV4(sqlite).bankImportBatches, after.bankImportBatches);
});

test("classificação e regras de grupo só alcançam pendências sem categoria do extrato escolhido", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  await atomic(sqlite, () => stageNubankRowsCore(db, parseNubankAccountCsv(header +
    debit(1, "10.00", "LOJAEXEMPLO A") + debit(2, "11.00", "LOJAEXEMPLO B"))));
  await atomic(sqlite, () => stageNubankRowsCore(db, parseNubankAccountCsv(header +
    debit(3, "12.00", "LOJAEXEMPLO A") + debit(4, "13.00", "LOJAEXEMPLO C"))));
  sqlite.exec("UPDATE bank_import_rows SET category='other' WHERE id=2");
  assert.equal((await getPendingCategoryGroupCore(db, 1, "brand")).count, 1);
  assert.equal(await categorizePendingGroupCore(db, 1, "food", "exact"), 1);
  sqlite.exec("UPDATE bank_import_rows SET category=NULL WHERE id=1");
  assert.deepEqual(await atomic(sqlite, () => rememberCategoryGroupCore(db, 1, "food", "brand")),
    { categorised: 1, rules: 1 });
  const backup = backupV4(sqlite);
  assert.deepEqual(backup.bankImportRows.map((row) => row.category), ["food", "other", null, null]);
  assert.deepEqual(backup.bankImportRules.map((row) => row.merchantKey), ["DEBIT:LOJAEXEMPLO A"]);
  assert.equal(backup.transactions.length, 0);
});


test("vínculo compartilhado com mesclagem bloqueia backup e reversão", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const sample = parseNubankAccountCsv(header + debit(1, "33.00", "LOJA") +
    debit(2, "33.00", "LOJA"));
  await atomic(sqlite, () => stageNubankRowsCore(db, sample));
  await atomic(sqlite, () => reviewBankItemCore(db, {
    itemId: 1, action: "import", category: "food", applyToSimilar: false, rememberRule: false,
  }));
  sqlite.exec("UPDATE bank_import_rows SET status='merged', transactionId=1 WHERE id=2");
  const batch = sqlite.prepare("SELECT createdAt FROM bank_import_batches").get();
  const preview = await previewBankBatchReversalCore(db, batch.createdAt);
  assert.equal(preview.eligible.length, 0);
  assert.equal(preview.blocked.length, 1);
  assert.throws(() => backupV4(sqlite), /mais de uma movimentação/);
  assert.equal(countActive(sqlite), 1);
});

test("aprovação individual revalida coincidência surgida após a prévia", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  await atomic(sqlite, () => stageNubankRowsCore(db,
    parseNubankAccountCsv(header + debit(1, "33.00", "LOJA"))));
  sqlite.exec("INSERT INTO transactions VALUES (1,'2026-11-01','expense',3300,'Manual',1,1,NULL,NULL,'food',NULL)");
  const decision = {
    itemId: 1, action: "import", category: "food", applyToSimilar: false, rememberRule: false,
  };
  await assert.rejects(() => atomic(sqlite, () => reviewBankItemCore(db, {
    ...decision, allowDuplicate: false,
  })), /possível duplicata/i);
  assert.equal(countActive(sqlite), 1);
  assert.equal(await countPendingCore(db), 1);
  await atomic(sqlite, () => reviewBankItemCore(db, { ...decision, allowDuplicate: true }));
  assert.equal(countActive(sqlite), 2);
});

test("restaurar a cópia anterior à primeira aprovação recupera a fila", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const sample = parseNubankAccountCsv(header + debit(1, "33.00", "LOJA"));
  await atomic(sqlite, () => stageNubankRowsCore(db, sample));
  const copy = backupV4(sqlite);
  await atomic(sqlite, () => reviewBankItemCore(db, {
    itemId: 1, action: "import", category: "food", applyToSimilar: false, rememberRule: false,
  }));
  assert.equal(countActive(sqlite), 1);
  await atomic(sqlite, () => replaceTransactions(db, copy));
  assert.equal(countActive(sqlite), 0);
  assert.equal(await countPendingCore(db), 1);
  assert.deepEqual(backupV4(sqlite).bankImportRows, copy.bankImportRows);
});

test("backup vazio preserva um banco que contém apenas regras aprendidas", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  sqlite.exec("INSERT INTO bank_import_rules VALUES (1,'nubank-account','DEBIT:LOJA','expense','import','food',1)");
  const empty = parseBackupFile({ version: 1, exportedAt: 1, transactions: [] });
  await assert.rejects(() => atomic(sqlite, () => replaceTransactions(db, empty)), /backup está vazio/i);
  assert.equal(backupV4(sqlite).bankImportRules.length, 1);
});

test("comparação e histórico retornam registros além dos limites antigos", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  sqlite.exec(`
    INSERT INTO bank_import_batches VALUES (40,'nubank-account','2026-11-01','2026-11-01',403,0,50);
    WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<201)
    INSERT INTO transactions
    SELECT n,'2026-11-01','expense',3300,'Compra sintética',n,n,NULL,NULL,'food',NULL FROM ids;

    WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<403)
    INSERT INTO bank_import_rows
      (id,source,sourceId,dateISO,type,amountCents,description,merchantKey,status,transactionId,createdAt,updatedAt)
    SELECT n,'nubank-account',printf('teste-%04d',n),'2026-11-01','expense',3300,'Compra sintética','DEBIT:TESTE',
      CASE WHEN n<=201 THEN 'merged' WHEN n<=402 THEN 'ignored' ELSE 'pending' END,
      CASE WHEN n<=201 THEN n ELSE NULL END,40,50
    FROM ids;
  `);
  const matches = await getExistingTransactionMatchesCore(db, 403);
  assert.equal(matches.length, 201);
  assert.equal(matches[25].id, 176);
  assert.equal(matches[25].linked, 1);
  const merged = await listMergedBankRowsCore(db, 40);
  const excluded = await listExcludedBankRowsCore(db, 40);
  assert.equal(merged[200].id, 1);
  assert.equal(excluded[200].id, 202);
});

test("arquivos de QA Android reconstituem o lançamento v1 e deixam quatro linhas na fila", async (t) => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
  const oldBackup = parseBackupFile(JSON.parse(fixture("qa-nubank-backup-v1.json")));
  await atomic(sqlite, () => replaceTransactions(db, oldBackup));
  const rows = parseNubankAccountCsv(fixture("qa-nubank-conta.csv"));
  const result = await atomic(sqlite, () => stageNubankRowsCore(db, rows));
  assert.equal(result.created, 4);
  assert.equal(result.repeated, 1);
  assert.equal(await countPendingCore(db), 4);
  const backup = backupV4(sqlite);
  assert.equal(backup.bankImportBatches[0].originalCount, 5);
  assert.equal(backup.bankImportRows.find(row => row.sourceId === "teste-0002").transactionId, 17);
  assert.deepEqual(backup.transactions, oldBackup.transactions);
});

test("conflitos do arquivo não alteram novembro nem liberam uma versão divergente já salva", async t => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const stage = rows => atomic(sqlite, () => stageNubankRowsCore(db, rows));
  await stage(parseNubankAccountCsv(header + debit(1,"10.00","Loja")));
  const review = inspectNubankAccountCsv(header + debit(2,"5.00","Posto","01/12/2026") +
    debit(3,"12.00","Loja","02/12/2026") + debit(3,"13.00","Loja","02/12/2026"));
  assert.equal((await stage(resolveNubankConflicts(review,[null]))).created, 1);
  assert.equal((await stage(resolveNubankConflicts(review,[4]))).created, 1);
  assert.equal((await stage(resolveNubankConflicts(review,[4]))).repeated, 2);
  await assert.rejects(stage(resolveNubankConflicts(review,[3])), /Conflito/);
  assert.deepEqual(sqlite.prepare("SELECT amountCents FROM bank_import_rows ORDER BY id").all()
    .map(r => r.amountCents), [1000,500,1300]);
  assert.equal(await countPendingCore(db), 3);
  assert.equal(countActive(sqlite), 0);
});

test("compra e estorno integral com o mesmo ID sobrevivem a ordem, sobreposição e backup", async t => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const stage = rows => atomic(sqlite, () => stageNubankRowsCore(db, rows));
  const purchase = debit(88,"25.10","POSTO","01/12/2026");
  const refund = "01/12/2026,25.10," + uuid(88) + ",Estorno de compra no débito - POSTO\n";
  const first = await stage(parseNubankAccountCsv(header + purchase));
  const pair = inspectNubankAccountCsv(header + refund + purchase + refund);
  const both = resolveNubankConflicts(pair, ["pair"]);
  const second = await stage(both);
  assert.deepEqual([second.created,second.repeated],[1,1]);
  for (const batch of [first,second]) {
    const a = await analyzeSmartBatchCore(db, batch.batchCreatedAt);
    assert.equal(a.ready, 0);
    assert.equal(a.items[0].refundPair, true);
  }
  const backup = backupV4(sqlite);
  assert.equal(backup.bankImportRows.length, 2);
  const corrupt = structuredClone(backup);
  corrupt.bankImportRows[1].amountCents++;
  assert.throws(() => parseBackupFile(corrupt), /Estorno incompatível/);
  await atomic(sqlite, () => replaceTransactions(db, backup));
  assert.equal((await stage(both)).repeated, 2);
  assert.equal((await stage(parseNubankAccountCsv(header + refund))).repeated, 1);
  assert.equal(countActive(sqlite), 0);
  assert.equal(await countPendingCore(db), 2);
});

test("dezembro: linhas 17 e 18 não entram na prévia das demais despesas", async t => {
  const { sqlite, db } = setup(t);
  await migrateDatabase(db);
  const csv = readFileSync(new URL("./fixtures/qa-dezembro.csv", import.meta.url), "utf8");
  const review = inspectNubankAccountCsv(csv);
  assert.deepEqual(review.conflicts[0].map(v => v.lines[0]), [17,18]);
  const rows = resolveNubankConflicts(review, ["pair"]);
  const stage = () => atomic(sqlite, () => stageNubankRowsCore(db, rows));
  const batch = await stage();
  const a = await analyzeSmartBatchCore(db, batch.batchCreatedAt);
  assert.deepEqual([a.count,a.ready,a.nonAccounting,a.expenseCents,a.incomeCents], [17,15,2,13500,0]);
  assert.equal((await stage()).repeated, 17);
  assert.equal(countActive(sqlite), 0);
});
