import type { SQLiteDatabase } from "expo-sqlite";
import { deliveryReceipts, parsePayments } from "../domain/payments.ts";
import type { Payment, PaymentData } from "../domain/payments";
import type { WorkShift } from "../domain/shifts";
import { listTransactions } from "./transactions.ts";

export function readPayments(db: Pick<SQLiteDatabase, "getAllAsync">): Promise<Payment[]> {
  return db.getAllAsync<Payment>(
    "SELECT shiftId, transactionId, amountCents FROM shift_payments ORDER BY shiftId, transactionId",
  );
}

export async function readPaymentData(db: SQLiteDatabase, shifts: WorkShift[]): Promise<PaymentData> {
  const receipts = deliveryReceipts(await listTransactions(db));
  const payments = parsePayments(await readPayments(db), shifts, receipts);
  return { shifts, receipts, payments };
}

// Executar dentro da mesma transação da criação da entrada ou do turno.
export async function writePayment(
  tx: SQLiteDatabase,
  shifts: WorkShift[],
  payment: Payment,
  expectedCents: number,
): Promise<void> {
  const { shiftId, transactionId, amountCents } = payment;
  const { payments, receipts } = await readPaymentData(tx, shifts);
  const previous = payments.find(p => p.shiftId === shiftId && p.transactionId === transactionId);
  if ((previous?.amountCents ?? 0) !== expectedCents || (!previous && amountCents === 0)) {
    throw new Error("O repasse mudou. Atualize os dados e tente novamente.");
  }

  if (amountCents === 0) {
    await tx.runAsync("DELETE FROM shift_payments WHERE shiftId=? AND transactionId=?", [
      shiftId, transactionId,
    ]);
    return;
  }
  parsePayments([...payments.filter(p => p !== previous), payment], shifts, receipts);
  await tx.runAsync(
    `INSERT INTO shift_payments (shiftId, transactionId, amountCents) VALUES (?, ?, ?)
     ON CONFLICT(shiftId, transactionId) DO UPDATE SET amountCents=excluded.amountCents`,
    [shiftId, transactionId, amountCents],
  );
}
