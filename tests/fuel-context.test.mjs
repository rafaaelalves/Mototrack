import assert from "node:assert/strict";
import test from "node:test";
import * as diary from "../src/domain/vehicleLog.ts";
import { parseBackupFile } from "../src/domain/backupValidation.ts";
import { initialLog, toLog } from "../src/ui/shifts/vehicleForm.ts";

const dateISO = "2026-01-10";
const fill = (odometerKm, changes = {}) => ({
  kind: "fuel",
  id: "f" + odometerKm,
  vehicleId: "v",
  dateISO,
  odometerKm,
  amountCents: 2500,
  litersMilli: 5000,
  full: true,
  restart: false,
  ...changes,
});
const uncertain = {
  full: false,
  fullUnknown: true,
  barsBefore: 0,
  fuelType: "Etanol",
};

test("edição distingue zero barras de leitura ausente e dúvida de parcial", () => {
  const draft = initialLog("fuel", dateISO, fill(20));
  assert.equal(draft.barsBefore, "");
  const log = toLog(
    {
      ...draft,
      full: "unknown",
      barsBefore: "0",
      fuelType: " Etanol ",
    },
    "f20",
    "v",
  );
  assert.deepEqual(log, fill(20, uncertain));
  const edited = initialLog("fuel", dateISO, log);
  assert.equal(edited.full, "unknown");
  assert.equal(edited.barsBefore, "0");
  assert.deepEqual(toLog(edited, "f20", "v"), log);
  assert.deepEqual(
    toLog({ ...edited, full: true, barsBefore: "", fuelType: "" }, "f20", "v"),
    fill(20),
  );
  for (const barsBefore of ["-1", "1,5", "abc"])
    assert.throws(() => toLog({ ...draft, barsBefore }, "f20", "v"));
});

test("backup v7 preserva campos novos e antigos e recusa leituras incoerentes", () => {
  const read = (vehicleLogs) =>
    parseBackupFile({
      version: 7,
      exportedAt: 100,
      transactions: [],
      bankImportRows: [],
      bankImportRules: [],
      bankImportBatches: [],
      bankImportEvents: [],
      payments: [],
      shiftData: {
        vehicles: [
          {
            id: "v",
            name: "Moto",
            consumptionMilli: null,
            priceMilli: null,
            reserveMilli: null,
          },
        ],
        shifts: [],
        revisions: [],
      },
      vehicleLogs,
    }).vehicleLogs;
  const logs = [fill(0), fill(20, uncertain)];
  assert.deepEqual(read(logs), logs);
  for (const patch of [
    { barsBefore: -1 },
    { barsBefore: 0.5 },
    { barsBefore: "2" },
    { fullUnknown: true },
    { fullUnknown: "sim" },
    { fuelType: 2 },
    { fuelType: " " },
  ])
    assert.throws(() => read([fill(0, patch)]));
});

test("distância e preço por parada são independentes dos intervalos completos", () => {
  const logs = [
    fill(400),
    fill(0),
    fill(75, { vehicleId: "b" }),
    fill(300),
    fill(100, { ...uncertain, barsBefore: 8, amountCents: 3125 }),
    fill(200, { full: false }),
    fill(500, uncertain),
  ];
  const { fills, summary } = diary.analyzeDiary(logs, "v");
  assert.equal(fills.get("f0").distanceKm, null);
  assert.equal(fills.get("f100").priceMilli, 6250);
  assert.equal(fills.get("f100").distanceKm, 100);
  assert.equal(fills.get("f100").interval, null);
  assert.equal(fills.get("f300").distanceKm, 100);
  assert.deepEqual(fills.get("f300").interval, {
    km: 300,
    litersMilli: 15000,
    consumptionMilli: 20000,
  });
  assert.equal(fills.get("f400").interval.litersMilli, 5000);
  assert.equal(fills.get("f500").interval, null);
  assert.equal(summary.litersMilli, 20000);
});

test("lacuna interrompe distância e exige nova referência confirmada", () => {
  const logs = [fill(0), fill(90, { ...uncertain, restart: true })];
  const { fills, referenceKm } = diary.analyzeDiary(logs, "v");
  assert.equal(fills.get("f90").distanceKm, null);
  assert.equal(referenceKm, null);
  const next = diary.analyzeDiary([...logs, fill(150)], "v");
  assert.equal(next.referenceKm, 150);
  assert.equal(next.fills.get("f150").interval, null);
});

test("texto para copiar limita paradas, exclui dados de outras motos, manutenção e IDs", () => {
  const logs = [
    fill(900, { vehicleId: "outra", fuelType: "oculto" }),
    { ...fill(110), kind: "service", name: "privado" },
    fill(80),
    fill(120, uncertain),
    fill(100, { restart: true }),
  ];
  const report = diary.fuelText(logs, "v", 2);
  assert.ok(
    report.indexOf("100 km") >= 0 &&
      report.indexOf("100 km") < report.indexOf("120 km"),
  );
  assert.match(report, /Etanol/);
  assert.match(report, /0 barras/);
  assert.match(report, /sem confirmação/);
  assert.match(report, /reinício/);
  assert.match(report, /R\$ 25,00/);
  assert.doesNotMatch(report, /privado|oculto|80 km|f100|f120/);
});
