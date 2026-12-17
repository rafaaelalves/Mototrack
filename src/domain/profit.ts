import {
  calculateShift,
  needsReview,
  type WorkShift,
  type Expense,
} from "./shifts.ts";
import { toISODate as localDay } from "../utils/format.ts";

export type Period = "month" | "90" | "all";
export type Metric = "perHour" | "perKm";
export const dimensions = {
  platform: "Plataforma",
  hour: "Horário",
  weekday: "Dia da semana",
  distance: "Distância",
  region: "Região",
  station: "Estação",
  vehicle: "Moto",
};
export type Dimension = keyof typeof dimensions;

export function moveMonth(month: string, delta: number) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}
export function periodRange(period: Period, month: string, today: string) {
  if (period === "all") return { start: "", end: today };
  if (period === "90") {
    const d = new Date(today + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - 89);
    return { start: d.toISOString().slice(0, 10), end: today };
  }
  const last = new Date(month + "-01T00:00:00Z");
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const end = last.toISOString().slice(0, 10);
  return { start: month + "-01", end: end < today ? end : today };
}

export function reportRows(
  shifts: WorkShift[],
  expenses: Expense[],
  now: number,
) {
  const today = localDay(new Date(now));
  const closed = shifts
    .filter((x) => x.endAt !== null && x.endAt <= now && x.localDate <= today)
    .sort((a, b) => a.startAt - b.startAt);
  // Antes dos filtros, para detectar sobreposição até entre veículos e meses.
  let latest: WorkShift | undefined;
  const overlaps = new Set<string>();
  for (const x of closed) {
    if (latest && latest.endAt! > x.startAt) {
      overlaps.add(x.id);
      overlaps.add(latest.id);
    }
    if (!latest || latest.endAt! < x.endAt!) latest = x;
  }
  return closed.reverse().map((shift) => {
    const calc = calculateShift(shift);
    const reason = overlaps.has(shift.id)
      ? "Horários sobrepostos"
      : needsReview(shift, expenses)
        ? "Gasto vinculado requer revisão"
        : calc.missing.join(" · ") || null;
    return {
      shift,
      date: shift.localDate,
      endDate: localDay(new Date(shift.endAt!)),
      elapsedMs: shift.endAt! - shift.startAt,
      margin: reason ? null : calc.margin,
      reason,
    };
  });
}
export type ReportRow = ReturnType<typeof reportRows>[number];

function sum(a: number, b: number) {
  if (!Number.isSafeInteger(a + b))
    throw Error("Totais muito grandes. Escolha um período menor.");
  return a + b;
}
function ratio(cents: number, factor: number, denominator: number) {
  if (!denominator) return null;
  const unit = BigInt(denominator);
  const rounded = Number(
    (BigInt(Math.abs(cents)) * BigInt(factor) + unit / BigInt(2)) / unit,
  );
  return Number.isSafeInteger(rounded) ? Math.sign(cents) * rounded : null;
}
export function summarize(rows: ReportRow[]) {
  let margin = 0,
    gross = 0,
    valid = 0,
    duration = 0,
    meters = 0,
    withKm = 0,
    kmMargin = 0;
  const parts = { count: 0, commute: 0, empty: 0, personal: 0, remaining: 0 };
  for (const r of rows) {
    if (r.margin === null) continue;
    valid++;
    margin = sum(margin, r.margin);
    gross = sum(gross, r.shift.grossCents!);
    duration = sum(duration, r.elapsedMs);
    const distance = r.shift.distanceMeters!;
    if (distance > 0) {
      meters = sum(meters, distance);
      kmMargin = sum(kmMargin, r.margin);
      withKm++;
    }
    const p = r.shift.distanceParts;
    if (p) {
      parts.count++;
      parts.commute += p.commuteMeters;
      parts.empty += p.emptyMeters;
      parts.personal += p.personalMeters;
      parts.remaining += distance - p.commuteMeters - p.emptyMeters;
    }
  }
  return {
    count: rows.length,
    valid,
    margin: valid ? margin : null,
    gross: valid ? gross : null,
    duration,
    meters,
    withKm,
    parts,
    perHour: ratio(margin, 3600000, duration),
    perKm: ratio(kmMargin, 1000, meters),
  };
}

const weekdays = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
function groupLabel(x: WorkShift, key: Dimension) {
  switch (key) {
    case "hour": {
      const start = new Date(x.startAt);
      const hour =
        x.localHour ??
        (localDay(start) === x.localDate ? start.getHours() : undefined);
      return hour === undefined
        ? ""
        : ["Madrugada", "Manhã", "Tarde", "Noite"][Math.floor(hour / 6)];
    }
    case "weekday":
      return weekdays[new Date(x.localDate + "T00:00:00Z").getUTCDay()];
    case "distance": {
      const m = x.distanceMeters;
      return m === null
        ? ""
        : m === 0
          ? "Sem deslocamento"
          : m < 25000
            ? "Menos de 25 km"
            : m < 50000
              ? "25 a menos de 50 km"
              : m < 100000
                ? "50 a menos de 100 km"
                : "100 km ou mais";
    }
    case "vehicle":
      return x.vehicle.name;
    default:
      return (x[key] ?? "").trim().replace(/\s+/g, " ");
  }
}
export function compare(rows: ReportRow[], key: Dimension, metric: Metric) {
  const groups = new Map<string, { label: string; rows: ReportRow[] }>();
  for (const r of rows) {
    const label = groupLabel(r.shift, key);
    const id =
      key === "vehicle"
        ? r.shift.vehicle.id
        : label.toLowerCase().normalize("NFC");
    const group = groups.get(id) ?? { label, rows: [] };
    group.rows.push(r);
    groups.set(id, group);
  }
  return Array.from(groups, ([id, group]) => {
    const stats = summarize(group.rows);
    const eligible = metric === "perHour" ? stats.valid : stats.withKm;
    const value =
      group.label && eligible >= 3 && eligible * 5 >= stats.count * 4
        ? stats[metric]
        : null;
    return {
      id,
      label: group.label || "Sem informação",
      eligible,
      value,
      rows: group.rows,
    };
  }).sort(
    (a, b) =>
      b.rows.length - a.rows.length || a.label.localeCompare(b.label, "pt-BR"),
  );
}
