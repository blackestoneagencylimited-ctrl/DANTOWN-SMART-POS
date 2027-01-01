import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateHistoricalUnitCost,
  filterSupplierPurchaseHistory,
  flattenSupplierPurchaseHistory,
} from "./supplierPurchaseHistory.js";

test("calculates historical unit cost from recorded line total and quantity", () => {
  assert.equal(calculateHistoricalUnitCost(1500, 3), 500);
  assert.equal(calculateHistoricalUnitCost(10, 4), 2.5);
});

test("does not calculate a price when source values are missing or invalid", () => {
  assert.equal(calculateHistoricalUnitCost(null, 3), null);
  assert.equal(calculateHistoricalUnitCost(100, 0), null);
  assert.equal(calculateHistoricalUnitCost(-1, 2), null);
  assert.equal(calculateHistoricalUnitCost(" ", 2), null);
  assert.equal(calculateHistoricalUnitCost(true, 2), null);
});

test("flattens item rows without inventing missing dates or costs", () => {
  const rows = flattenSupplierPurchaseHistory([
    {
      id: "history-1",
      supplier_name_as_written: "Supplier A",
      order_date: null,
      recorded_total: null,
      source_scan: "notebook-1",
      verification_status: "NEEDS_REVIEW",
      supplier_purchase_history_items: [
        {
          id: "item-1",
          item_description: "Cable",
          quantity: null,
          line_total: 500,
          unit_cost: 99,
          verification_status: "TOTAL_UNCLEAR",
        },
      ],
    },
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].orderDate, null);
  assert.equal(rows[0].calculatedUnitCost, null);
  assert.equal(rows[0].itemVerificationStatus, "TOTAL_UNCLEAR");
});

test("filters supplier, date, amount, verification and search, newest first", () => {
  const rows = [
    {
      supplierKey: "supplier-1",
      supplierName: "North Supply",
      orderDate: "2026-02-10",
      recordedTotal: "1200",
      verificationStatus: "VERIFIED",
      itemDescription: "Cable",
    },
    {
      supplierKey: "supplier-2",
      supplierName: "West Supply",
      orderDate: "2026-01-10",
      recordedTotal: "900",
      verificationStatus: "NEEDS_REVIEW",
      itemDescription: "Switch",
    },
  ];

  const result = filterSupplierPurchaseHistory(rows, {
    supplierKey: "supplier-1",
    fromDate: "2026-02-01",
    toDate: "2026-02-28",
    minAmount: "1000",
    maxAmount: "",
    verificationStatus: "VERIFIED",
    search: "cable",
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].supplierName, "North Supply");
});
