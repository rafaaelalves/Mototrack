import type { Rates, Vehicle } from "../../domain/shifts";
import type { VehicleLog } from "../../domain/vehicleLog";
import { decimal, units } from "./fields.ts";

export function initialLog(
  kind: VehicleLog["kind"],
  today: string,
  log?: VehicleLog,
) {
  const fuel = log?.kind === "fuel" ? log : null;
  const service = log?.kind === "service" ? log : null;
  return {
    kind,
    dateISO: log?.dateISO ?? today,
    km: decimal(log?.odometerKm ?? null, 0),
    amount: decimal(log?.amountCents ?? null, 2),
    liters: decimal(fuel?.litersMilli ?? null, 3),
    full: fuel?.fullUnknown ? ("unknown" as const) : (fuel?.full ?? null),
    fuelType: fuel?.fuelType ?? "",
    barsBefore: decimal(fuel?.barsBefore ?? null, 0),
    restart: fuel?.restart ?? false,
    name: service?.name ?? "",
    interval: decimal(service?.intervalKm ?? null, 0),
    dueDate: service?.dueDate ?? null,
  };
}
export function toLog(
  d: ReturnType<typeof initialLog>,
  id: string,
  vehicleId: string,
): VehicleLog {
  const odometerKm = units(d.km, 0, "Hodômetro"),
    amountCents = units(d.amount, 2, "Valor");
  if (odometerKm === null || amountCents === null)
    throw Error("Preencha o hodômetro e o valor pago.");
  const common = { id, vehicleId, dateISO: d.dateISO, odometerKm, amountCents };
  if (d.kind === "fuel") {
    const litersMilli = units(d.liters, 3, "Litros");
    if (!amountCents || !litersMilli)
      throw Error("Informe litros e valor maiores que zero.");
    if (d.full === null) throw Error("Indique se completou o tanque.");
    const fuelType = d.fuelType.trim();
    const barsBefore = units(d.barsBefore, 0, "Número de barras");
    return {
      ...common,
      kind: "fuel",
      litersMilli,
      full: d.full === true,
      ...(d.full === "unknown" && { fullUnknown: true as const }),
      ...(fuelType && { fuelType }),
      ...(barsBefore !== null && { barsBefore }),
      restart: d.restart,
    };
  }
  if (!d.name.trim()) throw Error("Informe o serviço realizado.");
  return {
    ...common,
    kind: "service",
    name: d.name.trim(),
    intervalKm: units(d.interval, 0, "Intervalo"),
    dueDate: d.dueDate,
  };
}
export function serviceStatus(
  log: Extract<VehicleLog, { kind: "service" }>,
  km: number,
  today: string,
) {
  const left =
    log.intervalKm === null ? null : log.odometerKm + log.intervalKm - km;
  return {
    left,
    due:
      (left !== null && left <= 0) ||
      (log.dueDate !== null && log.dueDate <= today),
  };
}
export function applyRate(
  v: Vehicle,
  key: keyof Rates,
  n: number | null,
): Vehicle {
  if (
    n === null ||
    !Number.isSafeInteger(n) ||
    n > 1e9 ||
    n < (key === "reserveMilli" ? 0 : 1)
  )
    throw Error("Estimativa indisponível.");
  return { ...v, [key]: n };
}
