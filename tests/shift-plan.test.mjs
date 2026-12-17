import test from "node:test";
import assert from "node:assert/strict";
import { planHistory, scenario } from "../src/domain/shiftPlan.ts";

const today = "2027-03-01";
const shift = (date, margin, hours = 1) => ({
  date,
  margin,
  elapsedMs: hours * 3600000,
});
const history = [
  shift("2026-12-10", 1000),
  shift("2026-12-10", 9000, 3),
  shift("2026-12-11", 0),
  shift("2026-12-11", 0),
  shift("2026-12-12", 4000),
  shift("2026-12-12", 4000),
];
test("quartis por dia ponderam as horas dos turnos dentro do dia", () => {
  assert.deepEqual(planHistory(history, today).rates, [1250, 2500, 3250]);
  assert.deepEqual(
    planHistory([...history, shift("2027-03-02", 4500)], today).rates,
    [1250, 2500, 3250],
  );
});
test("mínimos de dias, turnos e cobertura", () => {
  const missing = shift(today, null);
  for (const rows of [
    [],
    history.slice(1),
    history.map((x) => ({ ...x, date: today })),
    [...history, missing, shift(today, 50, 0)],
  ]) {
    assert.equal(planHistory(rows, today).rates, null);
  }
  assert.ok(
    planHistory([...history, history[0], history[1], missing, missing], today)
      .rates,
  );
});
test("meta usa centavos e arredonda tempo para cima sem mascarar perdas", () => {
  assert.deepEqual(scenario(3000, 150, 5000), {
    estimate: 4500,
    required: 167,
    missing: 500,
  });
  assert.deepEqual(scenario(3000, 200, 5000), {
    estimate: 6000,
    required: 167,
    missing: 0,
  });
  assert.deepEqual(scenario(-200, 100, 500), {
    estimate: -200,
    required: null,
    missing: 700,
  });
  assert.equal(scenario(0, 100, 500).required, null);
  assert.equal(scenario(150, 125, null).estimate, 188);
});
test("confere mês encerrado sem treinar no próprio mês nem em dados posteriores", () => {
  const rows = [shift(today, 30000), shift("2027-01-04", 6000, 2), ...history];
  assert.deepEqual(planHistory(rows, today).validation, {
    month: "2027-01",
    estimated: 5000,
    actual: 6000,
    error: -1000,
    elapsedMs: 7200000,
    valid: 1,
    total: 1,
  });
  assert.equal(planHistory(rows, "2027-01-30").validation, null);
  assert.equal(
    planHistory([...rows, shift("2027-01-05", null)], today).validation,
    null,
  );
});
test("turno encerrado no mês avaliado não entra no treino", () => {
  const rows = [
    ...history.slice(1),
    { ...history[0], date: "2026-12-31", endDate: "2027-01-01" },
    shift("2027-01-02", 4000),
  ];
  assert.equal(planHistory(rows, today).validation, null);
});
test("tempo para a meta respeita o arredondamento da margem em centavos", () => {
  assert.equal(scenario(150, 125, 188).required, 125);
});

test("uma mudança de fuso não permite treinar com dados do próprio mês", () => {
  const rows = [
    ...history.slice(1),
    { ...shift("2027-01-01", 9000), endDate: "2026-12-31" },
  ];
  assert.equal(planHistory(rows, today).validation, null);
});
test("arredonda perdas de meio centavo para longe de zero", () => {
  assert.equal(scenario(-150, 125, null).estimate, -188);
});

test("as horas necessárias são compatíveis com a margem arredondada no limite", () => {
  assert.deepEqual(scenario((125 * 60) / 14, 63, 338), {
    estimate: 338,
    missing: 0,
    required: 63,
  });
});
