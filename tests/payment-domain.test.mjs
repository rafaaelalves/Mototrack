import test from "node:test";
import assert from "node:assert/strict";
import {
  deliveryReceipts,
  parsePayments,
  paidFor,
  usedFrom,
} from "../src/domain/payments.ts";

const shifts = [
  { id: "a", grossCents: 8000, endAt: 9 },
  { id: "b", grossCents: 12000, endAt: 10 },
];
const receipts = [
  { id: 1, amountCents: 20000 },
  { id: 2, amountCents: 5000 },
];
const a = { shiftId: "a", transactionId: 1, amountCents: 8000 };
const b = { ...a, shiftId: "b", amountCents: 12000 };

test("R$ 200 recebidos uma vez quitam turnos de 80 e 120, inclusive em parcelas", () => {
  const links = parsePayments([a, b], shifts, receipts);
  assert.equal(paidFor(links, "a"), 8000);
  assert.equal(usedFrom(links, 1), 20000);
  const partial = parsePayments(
    [
      { ...a, amountCents: 3000 },
      { ...a, transactionId: 2, amountCents: 5000 },
      b,
    ],
    shifts,
    receipts,
  );
  assert.equal(paidFor(partial, "a"), 8000);
  assert.equal(usedFrom(partial, 1), 15000);
});
test("recusa excesso, turno aberto, ganho ausente, repetição e centavos inválidos", () => {
  for (const changes of [
    { amountCents: 8001 },
    { amountCents: 0 },
    { amountCents: -1 },
    { amountCents: 1.1 },
    { shiftId: "x" },
    { transactionId: 2 },
  ])
    assert.throws(() =>
      parsePayments([{ ...a, ...changes }], shifts, receipts),
    );
  for (const patch of [{ endAt: null }, { grossCents: null }])
    assert.throws(() =>
      parsePayments([a], [{ ...shifts[0], ...patch }], receipts),
    );
  assert.throws(() =>
    parsePayments([a, b], shifts, [{ id: 1, amountCents: 19999 }]),
  );
  const one = { ...a, amountCents: 1 };
  assert.throws(() => parsePayments([one, one], shifts, receipts));
});
test("só entradas ativas de entregas são elegíveis", () => {
  const tx = {
    id: 1,
    amountCents: 8000,
    title: "Plataforma",
    dateISO: "2026-12-01",
    distanceMeters: null,
    deletedAt: null,
    type: "income",
    category: "delivery",
  };
  const list = [
    tx,
    ...[
      { type: "expense" },
      { category: "salary" },
      { category: "one_off" },
      { deletedAt: 10 },
      { amountCents: 0 },
    ].map((patch, i) => ({ ...tx, id: i + 2, ...patch })),
  ];
  assert.deepEqual(
    deliveryReceipts(list).map((t) => t.id),
    [1],
  );
});
