import assert from "node:assert/strict";
import test from "node:test";
import {
  reportRows,
  summarize,
  compare,
  periodRange,
  moveMonth,
} from "../src/domain/profit.ts";
const hour = 3600000,
  start = Date.UTC(2026, 0, 31, 23),
  now = start + 100 * hour;
const vehicle = {
  id: "a",
  name: "Moto",
  consumptionMilli: 30000,
  priceMilli: 6000,
  reserveMilli: 100,
};
function shift(i, extra = {}) {
  const startAt = start + i * 4 * hour;
  return {
    id: String(i),
    startAt,
    endAt: startAt + hour,
    localDate: i ? "2026-02-01" : "2026-01-31",
    localHour: 23,
    vehicle,
    platform: " App   A ",
    station: "",
    region: "Centro",
    distanceMeters: 10000,
    grossCents: 2300,
    costs: [],
    confirmed: true,
    deliveries: null,
    revision: 1,
    ...extra,
  };
}
const rows = (shifts, expenses = []) => reportRows(shifts, expenses, now);
test("a data de início governa o período, sem abertos e sem futuros", () => {
  const data = rows([
    shift(0, { endAt: start + 2 * hour }),
    shift(1, { endAt: null }),
    shift(2, { endAt: now + 1 }),
    shift(3, { localDate: "2030-02-01" }),
  ]);
  assert.equal(data.length, 1);
  assert.equal(data[0].date, "2026-01-31");
  assert.deepEqual(periodRange("month", "2026-01", "2026-02-02"), {
    start: "2026-01-01",
    end: "2026-01-31",
  });
  assert.deepEqual(periodRange("90", "2026-02", "2026-02-02"), {
    start: "2025-11-05",
    end: "2026-02-02",
  });
  assert.equal(moveMonth("2026-01", -1), "2025-12");
  assert.equal(moveMonth("2025-12", 1), "2026-01");
  assert.equal(periodRange("month", "2024-02", "2024-03-01").end, "2024-02-29");
});
test("pondera horas e km pelos totais e preserva margem negativa e distância zero", () => {
  const summary = summarize(
    rows([
      shift(0),
      shift(1, {
        endAt: start + 7 * hour,
        distanceMeters: 30000,
        grossCents: 900,
      }),
      shift(2, { distanceMeters: 0, grossCents: 500 }),
    ]),
  );
  assert.equal(summary.margin, 2500);
  assert.equal(summary.perHour, 500);
  assert.equal(summary.perKm, 50);
  assert.equal(summary.withKm, 2);
  assert.equal(summary.duration, 5 * hour);
  assert.equal(summary.gross, 3700);
  assert.equal(summarize(rows([shift(1, { grossCents: 0 })])).perHour, -300);
  assert.equal(summarize(rows([shift(0, { distanceMeters: 0 })])).perKm, null);
  assert.equal(summarize([]).margin, null);
});
test("custos ausentes, alterados e intervalos sobrepostos ficam explícitos fora da margem", () => {
  const data = rows([
    shift(0, { distanceMeters: null }),
    shift(1, {
      costs: [
        { amountCents: 200, label: "Pedágio", transactionId: 3, updatedAt: 1 },
      ],
    }),
    shift(2, { endAt: start + 13 * hour }),
    shift(3),
    shift(4),
  ]);
  assert.equal(summarize(data).valid, 1);
  assert.equal(summarize(data).margin, 2000);
  assert.ok(data.filter((x) => x.margin === null).every((x) => x.reason));
  assert.equal(data.filter((x) => x.reason?.includes("sobrepos")).length, 2);
});
test("agrupa por nome normalizado e exige amostra e cobertura por indicador", () => {
  const data = rows([
    shift(0),
    shift(1, { platform: "app a" }),
    shift(2),
    shift(3, { distanceMeters: 0 }),
    shift(4, { confirmed: false }),
  ]);
  const [group] = compare(data, "platform", "perHour");
  assert.equal(group.rows.length, 5);
  assert.equal(group.value, 2075);
  assert.equal(compare(data, "platform", "perKm")[0].value, null);
  assert.equal(compare(data.slice(0, 2), "platform", "perHour")[0].value, null);
  assert.equal(compare(data, "station", "perHour")[0].value, null);
  assert.equal(compare(data, "hour", "perHour")[0].label, "Noite");
  assert.equal(compare(data, "region", "perHour")[0].label, "Centro");
});
test("km pessoais não entram no custo e a cobertura dos trajetos é separada", () => {
  const sample = summarize(
    rows([
      shift(0, {
        distanceParts: {
          commuteMeters: 1000,
          emptyMeters: 3000,
          personalMeters: 2000,
        },
      }),
      shift(1),
    ]),
  );
  assert.equal(sample.meters, 20000);
  assert.equal(sample.margin, 4000);
  assert.deepEqual(sample.parts, {
    count: 1,
    commute: 1000,
    empty: 3000,
    personal: 2000,
    remaining: 6000,
  });
});
