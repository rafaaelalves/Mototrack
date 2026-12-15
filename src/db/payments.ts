import type { SQLiteDatabase } from "expo-sqlite";
import type { Payment, PaymentData } from "../domain/payments";
import { readPaymentData, writePayment } from "./paymentCore.ts";
import { inTransaction, readShiftData } from "./shifts.ts";
import { insertTransaction } from "./transactions.ts";
import type { NewTransactionInput } from "./transactions";

export { readPayments } from "./paymentCore.ts";

export async function loadPayments(db: SQLiteDatabase): Promise<PaymentData> {
  let result!: PaymentData;
  await inTransaction(db, async (tx) => {
    result = await readPaymentData(tx, (await readShiftData(tx)).shifts);
  });
  return result;
}

export function setPayment(
  db: SQLiteDatabase,
  payment: Payment,
  expectedCents: number,
): Promise<void> {
  return inTransaction(db, async (tx) => {
    await writePayment(tx, (await readShiftData(tx)).shifts, payment, expectedCents);
  });
}

export async function createPaidEntry(
  db: SQLiteDatabase,
  input: NewTransactionInput,
  shiftId: string,
): Promise<number> {
  let transactionId!: number;
  await inTransaction(db, async (tx) => {
    transactionId = await insertTransaction(tx, input);
    const payment = { shiftId, transactionId, amountCents: input.amountCents };
    await writePayment(tx, (await readShiftData(tx)).shifts, payment, 0);
  });
  return transactionId;
}
