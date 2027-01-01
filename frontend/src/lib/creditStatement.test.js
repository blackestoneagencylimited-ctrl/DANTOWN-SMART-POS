import assert from "node:assert/strict";
import test from "node:test";
import { buildCreditStatement } from "./creditStatement.js";

test("builds a chronological statement from linked credit sales and payment records", () => {
  const entries = buildCreditStatement(
    [
      {
        id: "order-1",
        order_number: "INV-1",
        created_at: "2026-12-01T10:00:00Z",
        total: "1200",
        balance_amount: "700",
        payment_status: "PARTIAL",
      },
    ],
    [
      {
        id: "payment-1",
        order_id: "order-1",
        created_at: "2026-12-02T10:00:00Z",
        method: "MPESA",
        amount: "500",
        status: "CONFIRMED",
      },
      {
        id: "unlinked-payment",
        order_id: "another-order",
        created_at: "2026-12-03T10:00:00Z",
        amount: "999",
        status: "CONFIRMED",
      },
    ]
  );

  assert.deepEqual(
    entries.map(({ type, reference, debit, credit, orderBalance }) => ({
      type,
      reference,
      debit,
      credit,
      orderBalance,
    })),
    [
      {
        type: "Credit sale",
        reference: "INV-1",
        debit: 1200,
        credit: null,
        orderBalance: 700,
      },
      {
        type: "Payment record",
        reference: "INV-1",
        debit: null,
        credit: 500,
        orderBalance: null,
      },
    ]
  );
});

test("keeps missing and invalid numeric amounts blank instead of inventing values", () => {
  const [entry] = buildCreditStatement([
    {
      id: "order-1",
      order_number: "INV-1",
      created_at: null,
      total: null,
      balance_amount: "unknown",
    },
  ]);

  assert.equal(entry.debit, null);
  assert.equal(entry.orderBalance, null);
});
