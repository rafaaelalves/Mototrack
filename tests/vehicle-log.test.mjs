import assert from "node:assert/strict";
import test from "node:test";
import { analyzeVehicle, parseVehicleLogs } from "../src/domain/vehicleLog.ts";

const parse = (logs) => parseVehicleLogs(logs, [{ id: "v" }, { id: "b" }]);
const analyze = (logs) => analyzeVehicle(parse(logs), "v");
const base = { vehicleId: "v", dateISO: "2028-02-29", amountCents: 3000 };
const fuel = (odometerKm, changes = {}) => ({
  ...base,
  id: "f" + odometerKm,
  odometerKm,
  kind: "fuel",
  full: true,
  restart: false,
  litersMilli: 5000,
  ...changes,
});
const service = {
  ...base,
  id: "s",
  odometerKm: 100,
  kind: "service",
  name: "Troca de óleo",
  intervalKm: 1000,
  dueDate: "2028-03-01",
};

test("consumo ponderado entre completos, preço do último parcial e motos separadas", () => {
  const start = fuel(100);
  const end = fuel(500);
  const logs = [
    end,
    fuel(50, { full: false }),
    fuel(180, { full: false, litersMilli: 2000 }),
    fuel(600, { full: false, amountCents: 2000, litersMilli: 3000 }),
    start,
    fuel(300),
    fuel(700, { vehicleId: "b" }),
  ];
  const original = structuredClone(logs);
  const parsed = parse(logs);
  assert.deepEqual(analyzeVehicle(parsed, "v"), {
    fuelCents: 9000,
    observedMilli: 225,
    consumptionMilli: 33333,
    priceMilli: 6667,
    reserveMilli: null,
    start,
    end,
    cycles: 2,
    litersMilli: 12000,
    km: 400,
    latestKm: 600,
    services: [],
  });
  assert.deepEqual(parsed, original);
  assert.deepEqual(logs, original);
});

test("lacuna antes de parcial ou completo reinicia a medição", () => {
  const old = [fuel(0), fuel(100)];
  for (const full of [true, false]) {
    const restart = fuel(200, { restart: true, full });
    const logs = [...old, restart];
    assert.deepEqual(analyze(logs), {
      fuelCents: 0,
      observedMilli: null,
      consumptionMilli: null,
      priceMilli: 6000,
      reserveMilli: null,
      start: null,
      end: null,
      cycles: 0,
      litersMilli: 0,
      km: 0,
      latestKm: 200,
      services: [],
    });
    const result = analyze([...logs, fuel(300), fuel(500)]);
    assert.equal(result.start.odometerKm, full ? 200 : 300);
    assert.equal(result.consumptionMilli, full ? 30000 : 40000);
  }
});

test("reserva usa só o último serviço de cada nome e distingue zero de ausência", () => {
  const latest = {
    ...service,
    id: "a",
    name: " TROCA  de OLEO ",
    odometerKm: 120,
    amountCents: 5000,
  };
  const tire = {
    ...service,
    id: "p",
    name: "Pneu",
    intervalKm: 2000,
    dueDate: null,
  };
  const timed = { ...service, id: "t", name: "Inspeção", intervalKm: null };
  const result = analyze([latest, tire, timed, service, fuel(100)]);
  assert.equal(result.reserveMilli, 65);
  assert.equal(result.latestKm, 120);
  assert.deepEqual(new Set(result.services), new Set([latest, tire, timed]));
  assert.equal(
    analyze([service, { ...latest, intervalKm: null }]).reserveMilli,
    null,
  );
  assert.equal(analyze([{ ...service, amountCents: 0 }]).reserveMilli, 0);
  assert.equal(analyze([]).latestKm, null);
  assert.equal(analyze([service]).priceMilli, null);
});

test("recusa duplicatas e retrocesso em dias distintos, permite serviços no mesmo km", () => {
  const later = { ...service, dateISO: "2028-03-01", dueDate: null };
  assert.throws(() => parse([later, fuel(101)]), /hodômetro|quilometragem/i);
  assert.throws(
    () => parse([fuel(100), service, fuel(100, { id: "x" })]),
    /abastecimento/i,
  );
  assert.throws(
    () => parse([service, fuel(101, { id: service.id })]),
    /identificador/i,
  );
  parse([later, fuel(100), fuel(100, { id: "b", vehicleId: "b" })]);
});

test("valida formatos, referências, unidades, datas reais e próxima revisão", () => {
  for (const invalid of [
    null,
    {},
    [null],
    ...[
      { id: " " },
      { vehicleId: "x" },
      { kind: "other" },
      { amountCents: 0 },
      { dateISO: "2027-02-29" },
      { dateISO: "2028-2-29" },
      { odometerKm: -1 },
      { odometerKm: 1.5 },
      { litersMilli: 0 },
      { litersMilli: "10" },
      { amountCents: Number.MAX_SAFE_INTEGER },
      { restart: 0 },
      { full: "true" },
    ].map((patch) => [fuel(0, patch)]),
    ...[
      { name: " " },
      { intervalKm: 0 },
      { intervalKm: -1 },
      { amountCents: -1 },
      { dueDate: service.dateISO },
      { dueDate: "2028-02-30" },
      { dueDate: "2027-02-28" },
    ].map((patch) => [{ ...service, ...patch }]),
  ])
    assert.throws(() => parse(invalid));
});

test("não sugere parâmetros fora do limite dos turnos", () => {
  const result = analyze([
    fuel(0),
    fuel(2000, { litersMilli: 1, amountCents: 1e9 }),
    { ...service, amountCents: 1e9, intervalKm: 1 },
  ]);
  assert.equal(result.priceMilli, null);
  assert.equal(result.reserveMilli, null);
  assert.equal(result.consumptionMilli, null);
});

test("no mesmo dia e km, diferencia dois serviços e pede correção do repetido", () => {
  const duplicate = { ...service, id: "outro", name: "troca  DE oleo " };
  assert.throws(() => parse([service, duplicate]), /serviço/);
  parse([service, { ...duplicate, name: "Pneu" }]);
  parse([service, { ...duplicate, vehicleId: "b" }]);
});

test("custo por km e preço atual usam períodos diferentes", () => {
  const stats = analyze([
    fuel(100, { amountCents: 9000 }),
    fuel(200),
    fuel(230, { full: false, amountCents: 3500 }),
  ]);
  assert.equal(stats.fuelCents, 3000);
  assert.equal(stats.observedMilli, 300);
  assert.equal(stats.priceMilli, 7000);
  const reset = analyze([
    fuel(0),
    fuel(100),
    fuel(200, { restart: true }),
    fuel(500),
  ]);
  assert.equal(reset.fuelCents, 3000);
  assert.equal(reset.observedMilli, 100);
});

test("a reserva arredonda a soma dos serviços uma única vez em meio milésimo", () => {
  const logs = [4628, 4974, 5398].map((amountCents, i) => ({
    ...service,
    id: "a" + i,
    name: "Serviço " + i,
    odometerKm: 300 - i,
    intervalKm: 12000,
    amountCents,
  }));
  assert.equal(analyze(logs).reserveMilli, 13);
});
