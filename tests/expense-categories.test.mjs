import assert from "node:assert/strict";
import test from "node:test";
import { parseBackupFile } from "../src/domain/backupValidation.ts";
import { expenseCategoryLabel } from "../src/domain/categories.ts";
import { computePeriodStats } from "../src/domain/transaction.ts";

const labels = {
  fuel: "Combustível", food: "Alimentação", maintenance: "Manutenção",
  vehicle: "Veículo", health: "Saúde", other: "Outros",
  housing: "Moradia", utilities: "Contas da casa", transportation: "Transporte",
  education: "Educação", leisure: "Lazer", shopping: "Compras", subscriptions: "Assinaturas",
};
const transactions = [...Object.keys(labels), null].map((category, i) => ({
  id: i + 1, dateISO: "2026-05-02", type: "expense", category, title: "Despesa de teste",
  amountCents: 100 + i, createdAt: 1, updatedAt: 1, deletedAt: null, distanceMeters: null, notes: null,
}));

test("painel mantém cada despesa manual na sua categoria e separa as sem categoria", () => {
  const stats = computePeriodStats(transactions);
  assert.equal(stats.expenseCents, 1491);
  assert.equal(stats.uncategorizedCents, 113);
  for (const { category, amountCents } of transactions.slice(0, -1)) {
    assert.equal(expenseCategoryLabel(category), labels[category]);
    assert.equal(stats.expenseByCategoryCents[category], amountCents);
  }
});

test("backup v7 preserva categorias antigas e novas, sem aceitar categorias incompatíveis", () => {
  const file = {
    version: 7, exportedAt: 2, transactions, payments: [], vehicleLogs: [],
    shiftData: { vehicles: [], shifts: [], revisions: [] },
    bankImportRows: [], bankImportRules: [], bankImportBatches: [], bankImportEvents: [],
  };
  assert.deepEqual(parseBackupFile(file).transactions, transactions);
  for (const [type, category] of [["income", "housing"], ["expense", "salary"], ["expense", "unknown"]]) {
    const invalid = { ...transactions[0], type, category };
    assert.throws(() => parseBackupFile({ ...file, transactions: [invalid] }), /categoria não reconhecida/);
  }
});
