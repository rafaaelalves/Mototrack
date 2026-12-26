import type { Transaction, TransactionType } from "./transaction";
import { incomeCategoryLabel, expenseCategoryLabel } from "./categories.ts";

export type Dashboard = {
  mode: "delivery" | "personal";
  chart: boolean;
  categories: boolean;
  weekly: boolean;
  work: boolean;
};
export const defaults: Dashboard = {
  mode: "delivery",
  chart: true,
  categories: true,
  weekly: true,
  work: true,
};
export function parseDashboard(json: string | null): Dashboard {
  try {
    const p = JSON.parse(json ?? "null");
    if (!p || typeof p !== "object") return { ...defaults };
    const option = (k: Exclude<keyof Dashboard, "mode">) =>
      typeof p[k] === "boolean" ? p[k] : defaults[k];
    return {
      mode: p.mode === "personal" ? "personal" : "delivery",
      chart: option("chart"),
      categories: option("categories"),
      weekly: option("weekly"),
      work: option("work"),
    };
  } catch {
    return { ...defaults };
  }
}
export function resultShare(income: number, expense: number) {
  if (income <= 0) return null;
  const delta = income - expense;
  return (
    (Math.sign(delta) * Math.round((Math.abs(delta) * 1000) / income)) / 10
  );
}
export function comparison(
  current: Transaction[],
  previous: Transaction[],
  day: number | null,
  previousDays: number,
) {
  const through = day === null ? null : Math.min(day, previousDays);
  const net = (rows: Transaction[]) => {
    const sample = rows.filter(
      (x) => through === null || Number(x.dateISO.slice(8)) <= through,
    );
    return sample.length
      ? sample.reduce(
          (s, t) => s + (t.type === "income" ? t.amountCents : -t.amountCents),
          0,
        )
      : null;
  };
  const a = net(current),
    b = net(previous);
  return { delta: a === null || b === null ? null : a - b, through };
}
export function categoriesForMonth(
  items: Transaction[],
  type: TransactionType,
) {
  let total = 0;
  const groups = new Map<
    string,
    { key: string; label: string; value: number }
  >();
  for (const item of items) {
    if (item.type !== type) continue;
    const key = item.category ?? "uncategorized";
    const label =
      (item.type === "income"
        ? incomeCategoryLabel(item.category)
        : expenseCategoryLabel(item.category)) ?? "Sem categoria";
    const group = groups.get(key) ?? { key, label, value: 0 };
    group.value += item.amountCents;
    total += item.amountCents;
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))
    .map((row) => ({
      ...row,
      percent: total ? Math.round((1000 * row.value) / total) / 10 : 0,
    }));
}
export function canProject(items: Transaction[]) {
  return (
    new Set(
      items
        .filter(
          (x) =>
            x.type === "income" &&
            x.category === "delivery" &&
            x.amountCents > 0,
        )
        .map((x) => x.dateISO),
    ).size >= 3
  );
}
