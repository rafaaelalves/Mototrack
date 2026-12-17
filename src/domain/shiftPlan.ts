export type PlanRow = {
  date: string;
  endDate?: string;
  elapsedMs: number;
  margin: number | null;
};
const HOUR = 3600000;
export function roundCents(n: number) {
  return Math.sign(n) * Math.round(Math.abs(n));
}

function sample(rows: PlanRow[]) {
  const days = new Map<string, { margin: number; elapsedMs: number }>();
  let valid = 0,
    actual = 0,
    elapsedMs = 0;
  for (const row of rows) {
    if (
      row.margin === null ||
      !Number.isSafeInteger(row.margin) ||
      !Number.isSafeInteger(row.elapsedMs) ||
      row.elapsedMs <= 0
    )
      continue;
    const day = days.get(row.date) ?? { margin: 0, elapsedMs: 0 };
    day.margin += row.margin;
    day.elapsedMs += row.elapsedMs;
    days.set(row.date, day);
    valid++;
    actual += row.margin;
    elapsedMs += row.elapsedMs;
  }
  const covered = valid > 0 && valid * 5 >= rows.length * 4;
  const sorted = Array.from(
    days.values(),
    (d) => (d.margin * HOUR) / d.elapsedMs,
  ).sort((a, b) => a - b);
  function percentile(p: number) {
    const index = (sorted.length - 1) * p;
    const low = Math.floor(index);
    return (
      sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low)
    );
  }
  const rates =
    covered && valid >= 6 && days.size >= 3
      ? [0.25, 0.5, 0.75].map(percentile)
      : null;
  return {
    valid,
    total: rows.length,
    days: days.size,
    actual,
    elapsedMs,
    covered,
    rates,
  };
}

function validate(rows: PlanRow[], todayISO: string) {
  const current = todayISO.slice(0, 7);
  const months = new Set(rows.map((r) => r.date.slice(0, 7)));
  for (const month of [...months].sort().reverse()) {
    if (month >= current) continue;
    const test = sample(rows.filter((r) => r.date.startsWith(month)));
    if (!test.covered) continue;
    const train = sample(
      rows.filter(
        (r) =>
          r.date.slice(0, 7) < month &&
          (r.endDate ?? r.date).slice(0, 7) < month,
      ),
    );
    if (!train.rates) continue;
    const { actual, elapsedMs, valid, total } = test;
    const estimated = roundCents((train.rates[1] * elapsedMs) / HOUR);
    return {
      month,
      estimated,
      actual,
      error: estimated - actual,
      elapsedMs,
      valid,
      total,
    };
  }
  return null;
}

export function planHistory(rows: PlanRow[], todayISO: string) {
  const closed = rows.filter(
    (r) => r.date <= todayISO && (r.endDate ?? r.date) <= todayISO,
  );
  return { ...sample(closed), validation: validate(closed, todayISO) };
}

// Disponibilidade e tempo necessário em centésimos de hora.
export function scenario(rate: number, hours100: number, goal: number | null) {
  const at = (h: number) => roundCents((rate * h) / 100);
  const estimate = at(hours100);
  let required = null;
  if (goal !== null && rate > 0) {
    const candidate = Math.ceil(((goal - 0.5) * 100) / rate);
    // Corrige um possível desvio de ponto flutuante no limite de meio centavo.
    required =
      at(candidate - 1) >= goal
        ? candidate - 1
        : at(candidate) < goal
          ? candidate + 1
          : candidate;
  }
  return {
    estimate,
    required,
    missing: goal === null ? null : Math.max(0, goal - estimate),
  };
}
