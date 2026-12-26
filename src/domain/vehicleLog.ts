import type { Vehicle } from "./shifts";

export type VehicleLog = {
  id: string;
  vehicleId: string;
  dateISO: string;
  odometerKm: number;
  amountCents: number;
} & (
  | {
      kind: "fuel";
      litersMilli: number;
      full: boolean;
      restart: boolean;
      fuelType?: string;
      barsBefore?: number;
      fullUnknown?: true;
    }
  | {
      kind: "service";
      name: string;
      intervalKm: number | null;
      dueDate: string | null;
    }
);

type Service = VehicleLog & { kind: "service" };

function check(ok: unknown, field: string): asserts ok {
  if (!ok)
    throw new Error("Diário do veículo inválido. Confira " + field + ".");
}

function integer(value: unknown, field: string, min = 0) {
  check(
    typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= min &&
      value <= 1e9,
    field,
  );
  return value;
}

function date(value: unknown, field: string) {
  check(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), field);
  const day = new Date(value + "T00:00:00Z");
  check(
    Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value,
    field,
  );
  return value;
}

function parseEntry(input: unknown, vehicles: Set<string>): VehicleLog {
  check(
    input && typeof input === "object" && !Array.isArray(input),
    "o registro",
  );
  const row = input as Record<string, unknown>;
  const { id, vehicleId } = row;
  check(
    typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id),
    "o identificador",
  );
  check(typeof vehicleId === "string" && vehicles.has(vehicleId), "o veículo");
  const base = {
    id,
    vehicleId,
    dateISO: date(row.dateISO, "a data"),
    odometerKm: integer(row.odometerKm, "a quilometragem"),
    amountCents: integer(
      row.amountCents,
      "o valor",
      row.kind === "fuel" ? 1 : 0,
    ),
  };
  if (row.kind === "fuel") {
    const { full, restart } = row;
    check(
      typeof full === "boolean" && typeof restart === "boolean",
      "os dados do abastecimento",
    );
    const litersMilli = integer(row.litersMilli, "os litros", 1);
    const { fuelType, barsBefore, fullUnknown } = row;
    const fuel: VehicleLog = {
      ...base,
      kind: "fuel",
      full,
      restart,
      litersMilli,
    };
    if (fuelType !== undefined) {
      check(
        typeof fuelType === "string" &&
          fuelType.trim() &&
          fuelType.length <= 120,
        "o tipo de combustível",
      );
      fuel.fuelType = fuelType.trim();
    }
    if (barsBefore !== undefined)
      fuel.barsBefore = integer(barsBefore, "as barras antes de abastecer");
    if (fullUnknown !== undefined) {
      check(fullUnknown === true && !full, "a confirmação de tanque cheio");
      fuel.fullUnknown = true;
    }
    return fuel;
  }
  check(row.kind === "service", "o tipo de registro");
  const { name } = row;
  check(
    typeof name === "string" && name.trim() && name.length <= 120,
    "o nome do serviço",
  );
  const dueDate =
    row.dueDate === null ? null : date(row.dueDate, "a próxima revisão");
  check(
    !dueDate || dueDate > base.dateISO,
    "a próxima revisão, que deve ser posterior ao serviço",
  );
  const intervalKm =
    row.intervalKm === null
      ? null
      : integer(row.intervalKm, "o intervalo em km", 1);
  return { ...base, kind: "service", name, dueDate, intervalKm };
}

function serviceKey(log: Service) {
  return log.name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function chronological(a: VehicleLog, b: VehicleLog) {
  if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? -1 : 1;
  if (a.odometerKm !== b.odometerKm) return a.odometerKm - b.odometerKm;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

export function parseVehicleLogs(
  input: unknown,
  vehicles: Pick<Vehicle, "id">[],
): VehicleLog[] {
  check(Array.isArray(input), "a lista de registros");
  const vehicleIds = new Set(vehicles.map((v) => v.id));
  const logs = Array.from(input, (item) => parseEntry(item, vehicleIds));
  const ids = new Set<string>();
  const lastKm = new Map<string, number>();
  const services = new Set<string>();
  const lastFuel = new Map<string, number>();
  for (const log of [...logs].sort(chronological)) {
    const { id, vehicleId, odometerKm } = log;
    check(!ids.has(id), "o identificador repetido");
    ids.add(id);
    check(
      odometerKm >= (lastKm.get(vehicleId) ?? 0),
      "a quilometragem, que diminuiu entre datas",
    );
    lastKm.set(vehicleId, odometerKm);
    if (log.kind === "fuel") {
      check(
        lastFuel.get(vehicleId) !== odometerKm,
        "os abastecimentos na mesma quilometragem",
      );
      lastFuel.set(vehicleId, odometerKm);
    } else {
      const key = JSON.stringify([
        vehicleId,
        log.dateISO,
        odometerKm,
        serviceKey(log),
      ]);
      check(
        !services.has(key),
        "o serviço repetido no mesmo dia e km. Edite o registro anterior",
      );
      services.add(key);
    }
  }
  return logs;
}

function rate(value: number, min = 1) {
  const rounded = Math.round(value);
  return rounded >= min && rounded <= 1e9 ? rounded : null;
}

export function analyzeVehicle(logs: VehicleLog[], vehicleId: string) {
  return analyzeDiary(logs, vehicleId).summary;
}

type FillMeasurement = {
  priceMilli: number | null;
  distanceKm: number | null;
  interval: {
    km: number;
    litersMilli: number;
    consumptionMilli: number | null;
  } | null;
};

export function analyzeDiary(logs: VehicleLog[], vehicleId: string) {
  const fills = new Map<string, FillMeasurement>();
  let previousKm: number | null = null;
  const history = logs
    .filter((log) => log.vehicleId === vehicleId)
    .sort(chronological);
  const latest = new Map<string, Service>();
  let start: VehicleLog | null = null;
  let end: VehicleLog | null = null;
  let priceMilli: number | null = null;
  let cycles = 0;
  let litersMilli = 0;
  let pending = 0;
  let pendingCents = 0,
    fuelCents = 0;
  for (const log of history) {
    if (log.kind === "service") {
      const key = serviceKey(log);
      latest.set(key, log);
      continue;
    }
    priceMilli = rate((log.amountCents * 10000) / log.litersMilli);
    if (log.restart) {
      previousKm = null;
      start = end = null;
      pendingCents = fuelCents = 0;
      pending = litersMilli = cycles = 0;
    }
    const measurement: FillMeasurement = {
      priceMilli,
      distanceKm: previousKm === null ? null : log.odometerKm - previousKm,
      interval: null,
    };
    fills.set(log.id, measurement);
    previousKm = log.odometerKm;
    // O primeiro tanque cheio estabelece a referência. Só o próximo fecha o ciclo.
    if (!start) {
      if (log.full) start = log;
      continue;
    }
    pending += log.litersMilli;
    pendingCents += log.amountCents;
    if (log.full) {
      const km = log.odometerKm - (end ?? start).odometerKm;
      measurement.interval = {
        km,
        litersMilli: pending,
        consumptionMilli: rate((km * 1e6) / pending),
      };
      end = log;
      cycles++;
      litersMilli += pending;
      fuelCents += pendingCents;
      pendingCents = 0;
      pending = 0;
    }
  }

  const services = [...latest.values()].sort((a, b) => chronological(b, a));
  // Some em centavos antes da divisão e compense a perda de precisão
  // entre intervalos diferentes. Arredonde apenas o total da reserva.
  const byInterval = new Map<number, number>();
  for (const { intervalKm, amountCents } of services) {
    if (intervalKm !== null)
      byInterval.set(
        intervalKm,
        (byInterval.get(intervalKm) ?? 0) + amountCents,
      );
  }
  let reserve = 0,
    correction = 0;
  for (const [interval, cents] of byInterval) {
    const added = (cents * 10) / interval - correction;
    const next = reserve + added;
    correction = next - reserve - added;
    reserve = next;
  }
  const km = start && end ? end.odometerKm - start.odometerKm : 0;
  const summary = {
    fuelCents,
    observedMilli: km ? Math.round((fuelCents * 10) / km) : null,
    consumptionMilli: litersMilli ? rate((km * 1e6) / litersMilli) : null,
    priceMilli,
    reserveMilli: byInterval.size
      ? rate(reserve + reserve * Number.EPSILON, 0)
      : null,
    start: end ? start : null,
    end,
    cycles,
    litersMilli,
    km,
    latestKm: history[history.length - 1]?.odometerKm ?? null,
    services,
  };
  return { summary, fills, referenceKm: (end ?? start)?.odometerKm ?? null };
}

// Texto local para seleção manual. Não inclui IDs, perfil, caixa ou serviços.
export function fuelText(logs: VehicleLog[], vehicleId: string, limit = 12) {
  const fills = logs
    .filter(
      (x): x is VehicleLog & { kind: "fuel" } =>
        x.vehicleId === vehicleId && x.kind === "fuel",
    )
    .sort(chronological)
    .slice(-limit);
  const rows = fills.map((x) =>
    [
      x.dateISO.split("-").reverse().join("/"),
      x.odometerKm + " km",
      x.fuelType?.replace(/\s+/g, " "),
      (x.litersMilli / 1000).toFixed(3).replace(".", ",") + " L",
      "R$ " + (x.amountCents / 100).toFixed(2).replace(".", ","),
      x.barsBefore === undefined
        ? null
        : x.barsBefore +
          (x.barsBefore === 1 ? " barra antes" : " barras antes"),
      x.full
        ? "cheio após abastecer"
        : x.fullUnknown
          ? "tanque sem confirmação"
          : "parcial",
      x.restart ? "reinício da medição" : null,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  return rows.join("\n");
}
