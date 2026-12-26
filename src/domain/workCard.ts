import type { Payment } from "./payments";
import { reportRows, summarize } from "./profit.ts";
import type { Expense, WorkShift } from "./shifts";

export function workSummary(
  month: string,
  shifts: WorkShift[],
  expenses: Expense[],
  payments: Payment[],
  now: number,
) {
  // Detectar sobreposições antes de recortar pelo mês de início.
  const rows = reportRows(shifts, expenses, now).filter(
    (row) => row.date.slice(0, 7) === month,
  );
  const summary = summarize(rows);

  // Um turno sem custos completos ainda pode ter repasses confirmados.
  const paidByShift = new Map<string, number>();
  for (const { shiftId, amountCents } of payments) {
    paidByShift.set(shiftId, (paidByShift.get(shiftId) ?? 0) + amountCents);
  }
  let paid = 0,
    pending = 0,
    unknownGross = 0;
  for (const { shift } of rows) {
    if (shift.grossCents === null) {
      unknownGross++;
      continue;
    }
    const linked = paidByShift.get(shift.id) ?? 0;
    paid += linked;
    pending += shift.grossCents - linked;
    if (linked > shift.grossCents || !Number.isSafeInteger(paid + pending))
      throw Error("Confira os valores dos repasses.");
  }
  const known = rows.length > unknownGross;
  return {
    ...summary,
    unknownGross,
    paid: known ? paid : null,
    pending: known ? pending : null,
    active: shifts.some((shift) => shift.endAt === null),
  };
}
