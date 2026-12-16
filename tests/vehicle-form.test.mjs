import assert from "node:assert/strict";
import test from "node:test";
import { parseShiftData } from "../src/domain/shifts.ts";
import {
  initialLog,
  toLog,
  serviceStatus,
  applyRate,
} from "../src/ui/shifts/vehicleForm.ts";

const vehicle = {
  id: "m",
  name: "Moto",
  ownership: "rented",
  priceMilli: 6000,
  reserveMilli: 0,
  consumptionMilli: null,
};
const today = "2026-06-12";
test("o tipo do veículo sobrevive ao cadastro e continua opcional nos perfis antigos", () => {
  const read = (v) =>
    parseShiftData({ vehicles: [v], shifts: [], revisions: [] }).vehicles[0];
  assert.deepEqual(read(vehicle), vehicle);
  const { ownership, ...old } = vehicle;
  assert.deepEqual(read(old), old);
  assert.throws(() => read({ ...vehicle, ownership: "invalid" }));
});
test("abastecimento exige dados explícitos e preserva casas decimais e edição", () => {
  const draft = initialLog("fuel", today);
  assert.throws(() => toLog(draft, "a", "m"));
  const complete = { ...draft, km: "0", amount: "42,34", liters: "7,123" };
  assert.throws(() => toLog(complete, "a", "m"));
  const log = toLog({ ...complete, full: false }, "a", "m");
  assert.deepEqual(log, {
    id: "a",
    vehicleId: "m",
    dateISO: today,
    odometerKm: 0,
    amountCents: 4234,
    litersMilli: 7123,
    full: false,
    restart: false,
    kind: "fuel",
  });
  assert.deepEqual(toLog(initialLog("fuel", today, log), "a", "m"), log);
  for (const km of ["-1", "1.000", ""])
    assert.throws(() => toLog({ ...complete, km, full: true }, "a", "m"));
});
test("manutenção vence pelo primeiro limite atingido e aceita custo zero", () => {
  const draft = {
    ...initialLog("service", today),
    name: "Óleo",
    km: "12000",
    interval: "3000",
    amount: "0",
    dueDate: "2026-09-01",
  };
  const log = toLog(draft, "a", "m");
  assert.deepEqual(toLog(initialLog("service", today, log), "a", "m"), log);
  assert.deepEqual(serviceStatus(log, 14000, today), {
    due: false,
    left: 1000,
  });
  assert.equal(serviceStatus(log, 15000, today).due, true);
  assert.equal(serviceStatus(log, 14999, "2026-09-01").due, true);
  assert.deepEqual(
    serviceStatus({ ...log, intervalKm: null, dueDate: null }, 16000, today),
    { due: false, left: null },
  );
});
test("aplicar um parâmetro mantém os demais e preserva o perfil anterior", () => {
  const changed = applyRate(vehicle, "consumptionMilli", 32000);
  assert.deepEqual(changed, { ...vehicle, consumptionMilli: 32000 });
  assert.equal(vehicle.consumptionMilli, null);
  assert.throws(() => applyRate(vehicle, "priceMilli", null));
  assert.throws(() => applyRate(vehicle, "consumptionMilli", 0));
});

test("o formulário rejeita valor acima do limite do diário", () => {
  const draft = {
    ...initialLog("fuel", today),
    km: "1",
    amount: "10000000,01",
    liters: "5",
    full: true,
  };
  assert.throws(() => toLog(draft, "a", "m"));
});
