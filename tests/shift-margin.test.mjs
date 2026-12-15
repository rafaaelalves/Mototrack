import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateShift,
  parseShiftData,
  needsReview,
} from "../src/domain/shifts.ts";

const vehicle = {
  id: "v",
  name: "Moto",
  consumptionMilli: 30000,
  priceMilli: 6000,
  reserveMilli: 150,
};
const cost = {
  label: "Pedágio",
  amountCents: 500,
  transactionId: 8,
  updatedAt: 10,
};
const startAt = Date.UTC(2026, 4, 31, 18);
const shift = {
  id: "s",
  vehicle,
  startAt,
  endAt: startAt + 14400000,
  localDate: "2026-05-31",
  distanceMeters: 60000,
  grossCents: 15000,
  platform: "",
  station: "",
  deliveries: null,
  costs: [cost],
  confirmed: true,
  revision: 1,
};
const calc = (changes) => calculateShift({ ...shift, ...changes });

test("60 km e quatro horas, provisão separada do gasto direto", () => {
  assert.deepEqual(calc({}), {
    fuel: 1200,
    reserve: 900,
    direct: 500,
    margin: 12400,
    perHour: 3100,
    perKm: 207,
    missing: [],
  });
  assert.equal(calc({ grossCents: 0 }).margin, -2600);
  assert.equal(
    calc({ startAt: Date.UTC(2026, 4, 31, 23), endAt: Date.UTC(2026, 5, 1, 1) })
      .perHour,
    6200,
  );
  assert.equal(calc({ endAt: null }).perHour, null);
});
test("zero explícito, ausência, reserva dispensada e confirmação", () => {
  const blank = {
    ...vehicle,
    consumptionMilli: null,
    priceMilli: null,
    reserveMilli: null,
  };
  for (const changes of [
    { vehicle: blank },
    { distanceMeters: null },
    { confirmed: false },
    { grossCents: null },
  ]) {
    const a = calc(changes);
    assert.equal(a.margin, null);
    assert.equal(a.perHour, null);
    assert.ok(a.missing.length);
  }
  const a = calc({ vehicle: blank, distanceMeters: 0 });
  assert.equal(a.margin, 14500);
  assert.equal(a.perKm, null);
  assert.equal(calc({ vehicle: { ...vehicle, reserveMilli: 0 } }).reserve, 0);
});
test("arredonda separadamente duas parcelas de meio centavo", () => {
  const a = calc({
    distanceMeters: 1000,
    vehicle: {
      ...vehicle,
      consumptionMilli: 20000,
      priceMilli: 100,
      reserveMilli: 5,
    },
  });
  assert.deepEqual([a.fuel, a.reserve, a.margin], [1, 1, 14498]);
});
test("revisão de vínculo alterado, removido ou inelegível conserva memória", () => {
  const e = {
    id: 8,
    title: cost.label,
    amountCents: 500,
    updatedAt: 10,
    category: "other",
  };
  assert.equal(needsReview(shift, [e]), false);
  for (const items of [
    [],
    [{ ...e, updatedAt: 11 }],
    [{ ...e, amountCents: 501 }],
    [{ ...e, category: "fuel" }],
  ]) {
    assert.equal(needsReview(shift, items), true);
  }
  assert.equal(calc({}).margin, 12400);
});
test("histórico conserva taxas, valida números, vínculos e revisões", () => {
  const data = {
    vehicles: [{ ...vehicle, priceMilli: 9000 }],
    shifts: [shift],
    revisions: [],
  };
  assert.deepEqual(parseShiftData(data), data);
  for (const changes of [
    { revision: 2 },
    { endAt: startAt },
    { localDate: "2026-02-30" },
    { grossCents: 1.2 },
    { distanceMeters: -1 },
    { costs: [cost, cost] },
    { vehicle: { ...vehicle, consumptionMilli: 0 } },
  ]) {
    assert.throws(() =>
      parseShiftData({ ...data, shifts: [{ ...shift, ...changes }] }),
    );
  }
  assert.throws(() =>
    parseShiftData({ ...data, shifts: [shift, { ...shift, id: "s2" }] }),
  );
  assert.throws(() => parseShiftData({ ...data, vehicles: [] }));
  const corrected = { ...shift, revision: 2, vehicle: data.vehicles[0] };
  const history = parseShiftData({
    ...data,
    shifts: [corrected],
    revisions: [shift],
  });
  assert.equal(calculateShift(history.revisions[0]).margin, 12400);
  assert.equal(calculateShift(history.shifts[0]).margin, 11800);
});

test("um gasto do extrato mantém títulos longos na memória do cálculo", () => {
  const linked = { ...cost, label: "x".repeat(10000) };
  const parsed = parseShiftData({
    vehicles: [vehicle],
    revisions: [],
    shifts: [{ ...shift, costs: [linked] }],
  });
  assert.deepEqual(parsed.shifts[0].costs[0], linked);
});

test("a composição do bruto não soma adicionais duas vezes", () => {
  const grossBreakdown = {
    baseCents: 10000,
    extraCents: 3000,
    bonusCents: 2000,
  };
  const data = {
    vehicles: [vehicle],
    shifts: [{ ...shift, grossBreakdown }],
    revisions: [],
  };
  assert.deepEqual(parseShiftData(data), data);
  assert.equal(calculateShift(parseShiftData(data).shifts[0]).margin, 12400);
  for (const value of [-1, 1.5, 9999]) {
    assert.throws(() =>
      parseShiftData({
        ...data,
        shifts: [
          { ...shift, grossBreakdown: { ...grossBreakdown, baseCents: value } },
        ],
      }),
    );
  }
});

test("Alternar o detalhamento preserva a soma sem contar o total duas vezes", async () => {
  const { detailedGain } = await import("../src/ui/shifts/fields.ts");
  assert.deepEqual(detailedGain("80", "19,99", "20,01"), {
    grossCents: 12000,
    grossBreakdown: { baseCents: 8000, extraCents: 1999, bonusCents: 2001 },
  });
  assert.equal(detailedGain("", "", "").grossCents, null);
  assert.equal(detailedGain("", "0", "").grossCents, 0);
  assert.throws(() => detailedGain("10", "-1", ""));
});
