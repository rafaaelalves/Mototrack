import type { Transaction } from "./transaction";
import type { WorkShift } from "./shifts";

export type Payment = {
  shiftId: string;
  transactionId: number;
  amountCents: number;
};
export type Receipt = Pick<
  Transaction,
  "id" | "amountCents" | "dateISO" | "title" | "distanceMeters"
>;
export type PaymentData = {
  payments: Payment[];
  receipts: Receipt[];
  shifts: WorkShift[];
};

export function deliveryReceipts(transactions: Transaction[]): Receipt[] {
  return transactions
    .filter(
      (t) =>
        t.type === "income" &&
        t.category === "delivery" &&
        t.deletedAt === null &&
        Number.isSafeInteger(t.amountCents) &&
        t.amountCents > 0,
    )
    .map(({ id, title, amountCents, dateISO, distanceMeters }) => ({
      id,
      title,
      amountCents,
      dateISO,
      distanceMeters,
    }));
}

export function paidFor(payments: Payment[], shiftId: string) {
  return payments.reduce(
    (sum, p) => sum + (p.shiftId === shiftId ? p.amountCents : 0),
    0,
  );
}

export function usedFrom(payments: Payment[], transactionId: number) {
  return payments.reduce(
    (sum, p) => sum + (p.transactionId === transactionId ? p.amountCents : 0),
    0,
  );
}

// Cada centavo cabe tanto no bruto do turno quanto na entrada recebida.
// Validar o conjunto completo evita ultrapassar um limite somando parcelas.
export function parsePayments(
  input: unknown,
  shifts: WorkShift[],
  receipts: Receipt[],
): Payment[] {
  if (!Array.isArray(input)) throw new Error("Lista de repasses inválida.");
  const due = new Map(
    shifts
      .filter((s) => s.endAt !== null && s.grossCents !== null)
      .map((s) => [s.id, s.grossCents!]),
  );
  const available = new Map(receipts.map((t) => [t.id, t.amountCents]));
  const seen = new Set<string>();
  return input.map((value) => {
    if (!value || typeof value !== "object")
      throw new Error("Repasse inválido.");
    const { shiftId, transactionId, amountCents } = value;
    if (
      typeof shiftId !== "string" ||
      !Number.isSafeInteger(transactionId) ||
      transactionId <= 0 ||
      !Number.isSafeInteger(amountCents) ||
      amountCents <= 0
    )
      throw new Error("Valor ou vínculo de repasse inválido.");
    const key = shiftId + ":" + transactionId;
    if (seen.has(key)) throw new Error("Repasse duplicado para este turno.");
    seen.add(key);
    const balance = due.get(shiftId);
    const free = available.get(transactionId);
    if (balance === undefined)
      throw new Error(
        "O repasse exige um turno encerrado com ganho informado.",
      );
    if (free === undefined)
      throw new Error("O repasse exige uma entrada ativa de entregas.");
    if (amountCents > balance)
      throw new Error("O repasse ultrapassa o ganho disponível do turno.");
    if (amountCents > free)
      throw new Error("O repasse ultrapassa o saldo disponível da entrada.");
    due.set(shiftId, balance - amountCents);
    available.set(transactionId, free - amountCents);
    return { shiftId, transactionId, amountCents };
  });
}
