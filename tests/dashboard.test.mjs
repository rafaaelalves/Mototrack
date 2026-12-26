import assert from "node:assert/strict";
import test from "node:test";
import {
  parseDashboard,
  resultShare,
  comparison,
  categoriesForMonth,
  canProject,
} from "../src/domain/dashboard.ts";
const tx = (type, category, amountCents, day = 2) => ({
  type,
  category,
  amountCents,
  dateISO: "2026-01-" + String(day).padStart(2, "0"),
  deletedAt: null,
});
test("preferência ausente ou inválida preserva o painel de entregas", () => {
  const defaults = parseDashboard(null);
  assert.equal(defaults.mode, "delivery");
  assert.deepEqual(parseDashboard("{"), defaults);
  assert.deepEqual(parseDashboard('{"mode":"typo","chart":"false"}'), defaults);
  assert.deepEqual(
    parseDashboard(
      JSON.stringify({ ...defaults, chart: false, mode: "personal" }),
    ),
    { ...defaults, chart: false, mode: "personal" },
  );
});
test("resultado sobre entradas não inventa economia com denominador zero", () => {
  assert.equal(resultShare(0, 0), null);
  assert.equal(resultShare(0, 100), null);
  assert.equal(resultShare(100, 125), -25);
  assert.equal(resultShare(100, 0), 100);
  assert.equal(resultShare(300, 200), 33.3);
});
test("compara o mesmo trecho do mês anterior, limitando ao mês mais curto", () => {
  const income = tx("income", "salary", 1000);
  const expense = tx("expense", "food", 100, 21);
  assert.deepEqual(comparison([income, expense], [income, expense], 10, 31), {
    delta: 0,
    through: 10,
  });
  assert.deepEqual(
    comparison([income, tx("expense", "food", 80, 31)], [income], 31, 28),
    { delta: 0, through: 28 },
  );
  assert.deepEqual(comparison([income, expense], [income], null, 31), {
    delta: -100,
    through: null,
  });
  assert.equal(comparison([income], [expense], 10, 31).delta, null);
});
test("agrupa todos os valores de cada tipo com percentual, incluindo sem categoria", () => {
  const rows = [
    tx("income", "salary", 500),
    tx("expense", "food", 100),
    tx("expense", "food", 200),
    tx("expense", null, 100),
  ];
  const expense = categoriesForMonth(rows, "expense");
  assert.deepEqual(
    expense.map((x) => [x.key, x.value, x.percent]),
    [
      ["food", 300, 75],
      ["uncategorized", 100, 25],
    ],
  );
  assert.equal(categoriesForMonth(rows, "income")[0].value, 500);
  assert.deepEqual(categoriesForMonth([], "income"), []);
});
test("só mostra tendência de entregas a partir de três datas distintas", () => {
  const one = tx("income", "delivery", 100);
  assert.equal(
    canProject([one, one, one, tx("income", "salary", 500, 3)]),
    false,
  );
  assert.equal(
    canProject([
      one,
      { ...one, dateISO: "2026-01-03" },
      { ...one, dateISO: "2026-01-04" },
    ]),
    true,
  );
});

test("categorias com valor zero não impedem o resumo das demais", () => {
  const rows = [
    "housing",
    "food",
    "fuel",
    "health",
    "other",
    "maintenance",
  ].map((key, i) => tx("expense", key, i * 100));
  const groups = categoriesForMonth(rows, "expense");
  assert.equal(groups.length, 5);
  assert.equal(
    groups.reduce((s, g) => s + g.value, 0),
    1500,
  );
});
