import assert from "node:assert/strict";
import test from "node:test";
import * as card from "../src/domain/workCard.ts";

const hour = 3600000;
const start = Date.UTC(2026, 0, 31, 23);
const now = start + 5 * hour;
function shift(index, extra = {}) {
  const startAt = start + index * hour;
  return {
    id: String(index),
    startAt,
    endAt: startAt + hour,
    localDate: index ? "2026-02-01" : "2026-01-31",
    vehicle: {
      id: "a",
      name: "Moto",
      consumptionMilli: 30000,
      priceMilli: 6000,
      reserveMilli: 100,
    },
    distanceMeters: 10000,
    grossCents: 2300,
    confirmed: true,
    costs: [],
    ...extra,
  };
}
const part = (shiftId, amountCents, transactionId = 1) => ({
  shiftId,
  amountCents,
  transactionId,
});
const summary = (shifts, payments = [], month = "2026-02") =>
  card.workSummary(month, shifts, [], payments, now);

test("uma entrada vinculada quita um turno sem aumentar a margem", () => {
  const data = summary([shift(1)], [part("1", 2300)]);
  assert.equal(data.margin, 2000);
  assert.equal(data.perHour, 2000);
  assert.equal(data.perKm, 200);
  assert.equal(data.valid, 1);
  assert.equal(data.count, 1);
  assert.equal(data.paid, 2300);
  assert.equal(data.pending, 0);
});

test("rateio e parcelas seguem o mês inicial do turno, mesmo sem margem calculável", () => {
  const shifts = [
    shift(0),
    shift(1, { distanceMeters: null }),
    shift(2, { grossCents: null }),
    shift(3),
  ];
  const data = summary(shifts, [
    part("0", 2200),
    part("1", 500),
    part("1", 100, 2),
  ]);
  assert.equal(data.count, 3);
  assert.equal(data.valid, 1);
  assert.equal(data.margin, 2000);
  assert.equal(data.paid, 600);
  assert.equal(data.pending, 4000);
  assert.equal(data.unknownGross, 1);
});

test("distingue ganho desconhecido de zero", () => {
  const missing = summary([shift(1, { grossCents: null })]);
  assert.equal(missing.paid, null);
  assert.equal(missing.pending, null);
  assert.equal(missing.margin, null);
  const zero = summary([shift(1, { grossCents: 0 })]);
  assert.equal(zero.pending, 0);
  assert.equal(zero.margin, -300);
});

test("detecta conflito entre meses antes do filtro e separa o turno ativo dos encerrados", () => {
  const data = summary([
    shift(0, { endAt: start + 2 * hour }),
    shift(1),
    shift(4, { endAt: null }),
    shift(5),
  ]);
  assert.equal(data.count, 1);
  assert.equal(data.margin, null);
  assert.equal(data.pending, 2300);
  assert.equal(data.active, true);
  assert.equal(summary([]).count, 0);
});
