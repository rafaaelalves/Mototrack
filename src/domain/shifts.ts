export type Rates = {
  consumptionMilli: number | null;
  priceMilli: number | null;
  reserveMilli: number | null;
};
export type Vehicle = Rates & {
  id: string;
  name: string;
  ownership?: "owned" | "rented";
};
export type DirectCost = {
  label: string;
  amountCents: number;
  transactionId: number | null;
  updatedAt: number | null;
};
export type WorkShift = {
  id: string;
  vehicle: Vehicle;
  startAt: number;
  endAt: number | null;
  localDate: string;
  localHour?: number;
  region?: string;
  distanceParts?: {
    commuteMeters: number;
    emptyMeters: number;
    personalMeters: number;
  };
  distanceMeters: number | null;
  grossCents: number | null;
  grossBreakdown?: {
    baseCents: number;
    extraCents: number;
    bonusCents: number;
  };
  platform: string;
  station: string;
  deliveries: number | null;
  costs: DirectCost[];
  confirmed: boolean;
  revision: number;
};
export type ShiftData = {
  vehicles: Vehicle[];
  shifts: WorkShift[];
  revisions: WorkShift[];
};
export type Expense = {
  id: number;
  title: string;
  amountCents: number;
  updatedAt: number;
  dateISO: string;
  category: string | null;
};

// A multiplicação pode ultrapassar a precisão de Number mesmo com fatores válidos.
// Arredondamos cada parcela uma vez, em centavos, com empates para longe de zero.
function roundedProduct(a: number, b: number, divisor: number): number | null {
  const n = BigInt(Math.abs(a)) * BigInt(b);
  const d = BigInt(divisor);
  const result = Number((n + d / BigInt(2)) / d);
  if (!Number.isSafeInteger(result)) return null;
  return a < 0 && result ? -result : result;
}

export function calculateShift(s: WorkShift) {
  const { consumptionMilli, priceMilli, reserveMilli } = s.vehicle;
  const meters = s.distanceMeters;
  const missing: string[] = [];
  const direct = s.costs.reduce((sum, c) => sum + c.amountCents, 0);
  let fuel: number | null = null;
  let reserve: number | null = null;
  if (meters === null) missing.push("Distância de trabalho");
  else if (meters === 0) fuel = reserve = 0;
  else {
    if (!consumptionMilli) missing.push("Consumo da moto");
    if (!priceMilli) missing.push("Preço do litro");
    if (consumptionMilli && priceMilli) {
      fuel = roundedProduct(meters, priceMilli, consumptionMilli * 10);
      if (fuel === null) missing.push("Revisar valor do combustível");
    }
    if (reserveMilli === null) missing.push("Reserva por km");
    else reserve = roundedProduct(meters, reserveMilli, 10000);
  }
  if (s.grossCents === null) missing.push("Ganho bruto");
  if (!s.confirmed) missing.push("Confirmar gastos diretos");
  const net =
    s.grossCents !== null && fuel !== null && reserve !== null && s.confirmed
      ? s.grossCents - fuel - reserve - direct
      : null;
  if (net !== null && !Number.isSafeInteger(net))
    missing.push("Revisar valores");
  const margin = missing.length ? null : net;
  const elapsed = s.endAt === null ? 0 : s.endAt - s.startAt;
  return {
    fuel,
    reserve,
    direct,
    margin,
    perHour:
      margin !== null && elapsed > 0
        ? roundedProduct(margin, 3600000, elapsed)
        : null,
    perKm:
      margin !== null && meters ? roundedProduct(margin, 1000, meters) : null,
    missing,
  };
}

export function needsReview(s: WorkShift, expenses: Expense[]): boolean {
  return s.costs.some((c) => {
    if (c.transactionId === null) return false;
    const e = expenses.find((item) => item.id === c.transactionId);
    return (
      !e ||
      e.category === "fuel" ||
      e.category === "maintenance" ||
      e.amountCents !== c.amountCents ||
      e.updatedAt !== c.updatedAt ||
      e.title !== c.label
    );
  });
}

function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error("Dados de turno inválidos. Confira " + field + ".");
}
function record(value: unknown): Record<string, unknown> {
  check(
    value && typeof value === "object" && !Array.isArray(value),
    "o registro",
  );
  return value as Record<string, unknown>;
}
function list(value: unknown): unknown[] {
  check(Array.isArray(value), "as listas de veículos, turnos e gastos");
  return value;
}
function integer(
  value: unknown,
  field: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) {
  check(
    typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= min &&
      value <= max,
    field,
  );
  return value;
}
function optional(
  value: unknown,
  field: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) {
  return value === null ? null : integer(value, field, min, max);
}
function text(value: unknown, field: string, required = false, max = 120) {
  check(
    typeof value === "string" &&
      value.length <= max &&
      (!required || value.trim()),
    field,
  );
  return value;
}
function id(value: unknown) {
  check(
    typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value),
    "o identificador",
  );
  return value;
}
function parseVehicle(input: unknown): Vehicle {
  const v = record(input);
  const ownership = v.ownership;
  check(
    ownership === undefined || ownership === "owned" || ownership === "rented",
    "o tipo do veículo",
  );
  return {
    ...(ownership === undefined ? {} : { ownership }),
    id: id(v.id),
    name: text(v.name, "o nome da moto", true),
    consumptionMilli: optional(v.consumptionMilli, "o consumo", 1, 1e9),
    priceMilli: optional(v.priceMilli, "o preço", 1, 1e9),
    reserveMilli: optional(v.reserveMilli, "a reserva", 0, 1e9),
  };
}
function parseCost(input: unknown): DirectCost {
  const c = record(input);
  check(
    (c.transactionId === null) === (c.updatedAt === null),
    "o vínculo do gasto",
  );
  return {
    label: text(c.label, "a descrição do gasto", true, 10000),
    amountCents: integer(c.amountCents, "o valor do gasto", 1, 1e12),
    transactionId: optional(c.transactionId, "o lançamento", 1),
    updatedAt: optional(c.updatedAt, "a atualização do gasto"),
  };
}
export function parseDistanceParts(
  input: unknown,
  distanceMeters: number | null,
) {
  const parts = record(input);
  const commuteMeters = integer(
    parts.commuteMeters,
    "a ida e volta ao trabalho",
    0,
    1e9,
  );
  const emptyMeters = integer(parts.emptyMeters, "o retorno vazio", 0, 1e9);
  const personalMeters = integer(
    parts.personalMeters,
    "os km pessoais",
    0,
    1e9,
  );
  check(
    distanceMeters !== null,
    "a distância total de trabalho antes de detalhar",
  );
  check(
    commuteMeters + emptyMeters <= distanceMeters,
    "a soma de ida, volta e retorno vazio. Ela excede a distância de trabalho",
  );
  return { commuteMeters, emptyMeters, personalMeters };
}
function parseShift(input: unknown): WorkShift {
  const s = record(input);
  const startAt = integer(s.startAt, "o início", 1, 8640000000000000);
  const endAt = optional(
    s.endAt,
    "o fim do turno",
    startAt + 1,
    8640000000000000,
  );
  const localDate = text(s.localDate, "a data");
  const date = new Date(localDate + "T00:00:00Z");
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(localDate) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === localDate,
    "a data do turno",
  );
  let grossBreakdown: WorkShift["grossBreakdown"];
  if (s.grossBreakdown !== undefined) {
    const values = record(s.grossBreakdown);
    grossBreakdown = {
      baseCents: integer(values.baseCents, "a garantia", 0, 1e12),
      extraCents: integer(values.extraCents, "os excedentes", 0, 1e12),
      bonusCents: integer(values.bonusCents, "os adicionais", 0, 1e12),
    };
    check(
      grossBreakdown.baseCents +
        grossBreakdown.extraCents +
        grossBreakdown.bonusCents ===
        s.grossCents,
      "a composição do ganho bruto",
    );
  }
  const distanceMeters = optional(s.distanceMeters, "a distância", 0, 1e9);
  const costs = list(s.costs).map(parseCost);
  check(
    Number.isSafeInteger(costs.reduce((sum, c) => sum + c.amountCents, 0)),
    "o total dos gastos",
  );
  check(typeof s.confirmed === "boolean", "a confirmação dos gastos");
  return {
    id: id(s.id),
    vehicle: parseVehicle(s.vehicle),
    startAt,
    endAt,
    localDate,
    distanceMeters,
    ...(s.distanceParts === undefined
      ? {}
      : { distanceParts: parseDistanceParts(s.distanceParts, distanceMeters) }),
    ...(s.localHour === undefined
      ? {}
      : { localHour: integer(s.localHour, "a hora de início", 0, 23) }),
    ...(s.region === undefined ? {} : { region: text(s.region, "a região") }),
    ...(grossBreakdown ? { grossBreakdown } : {}),
    grossCents: optional(s.grossCents, "o ganho", 0, 1e12),
    platform: text(s.platform, "a plataforma"),
    station: text(s.station, "a estação"),
    deliveries: optional(s.deliveries, "as entregas", 0, 1e6),
    costs,
    confirmed: s.confirmed,
    revision: integer(s.revision, "a revisão", 1),
  };
}

export function parseShiftData(input: unknown): ShiftData {
  const data = record(input);
  const vehicles = list(data.vehicles).map(parseVehicle);
  const shifts = list(data.shifts).map(parseShift);
  const revisions = list(data.revisions).map(parseShift);
  const vehicleIds = new Set(vehicles.map((v) => v.id));
  const current = new Map(shifts.map((s) => [s.id, s.revision]));
  check(
    vehicleIds.size === vehicles.length && current.size === shifts.length,
    "IDs repetidos",
  );
  check(
    shifts.filter((s) => s.endAt === null).length <= 1,
    "mais de um turno aberto",
  );
  const activeLinks = new Set<number>();
  const history = new Set<string>();
  for (const shift of [...shifts, ...revisions]) {
    check(vehicleIds.has(shift.vehicle.id), "a moto do turno");
    const links = new Set<number>();
    for (const cost of shift.costs) {
      if (cost.transactionId === null) continue;
      check(!links.has(cost.transactionId), "gasto repetido");
      links.add(cost.transactionId);
    }
    const latest = current.get(shift.id);
    const key = shift.id + ":" + shift.revision;
    check(
      latest && shift.revision <= latest && !history.has(key),
      "o histórico de revisões",
    );
    history.add(key);
    if (shift.revision === latest) {
      for (const link of links) {
        check(!activeLinks.has(link), "gasto já vinculado a outro turno");
        activeLinks.add(link);
      }
    }
  }
  check(
    shifts.reduce((n, s) => n + s.revision - 1, 0) === revisions.length,
    "revisões ausentes",
  );
  return { vehicles, shifts, revisions };
}
