import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSevenDaySalesTrend,
  countLowStockLines,
  getBusinessDateRanges,
  isCancelledOrder,
  rankRecentProducts,
} from "./businessDashboard.js";

test("uses Nairobi calendar boundaries across UTC month and year changes", () => {
  const ranges = getBusinessDateRanges(new Date("2026-12-31T22:30:00Z"));

  assert.equal(ranges.today, "2027-01-01");
  assert.equal(ranges.todayStart, "2027-01-01T00:00:00+03:00");
  assert.equal(ranges.tomorrowStart, "2027-01-02T00:00:00+03:00");
  assert.equal(ranges.monthStart, "2027-01-01T00:00:00+03:00");
  assert.equal(ranges.monthEnd, "2027-02-01T00:00:00+03:00");
  assert.equal(ranges.trendStart, "2026-12-26");
  assert.equal(ranges.trendStartStart, "2026-12-26T00:00:00+03:00");
});

test("sales trend excludes cancelled orders and groups sales by Nairobi date", () => {
  const trend = buildSevenDaySalesTrend(
    [
      { order_status: "COMPLETED", created_at: "2026-12-31T22:00:00Z", total: "100" },
      { order_status: "CANCELLED", created_at: "2026-12-31T22:30:00Z", total: "500" },
      { order_status: "PAID", created_at: "2026-12-26T08:00:00Z", total: "25" },
    ],
    "2027-01-01"
  );

  assert.equal(trend.length, 7);
  assert.deepEqual(
    trend.filter((day) => day.total > 0),
    [
      { date: "2026-12-26", total: 25 },
      { date: "2027-01-01", total: 100 },
    ]
  );
  assert.equal(isCancelledOrder({ order_status: "voided" }), true);
});

test("ranks recent products by recorded quantity and ignores unclear rows", () => {
  assert.deepEqual(
    rankRecentProducts([
      { product_name_snapshot: "Cable", quantity: 2 },
      { product_name_snapshot: "Switch", quantity: "4" },
      { product_name_snapshot: "Cable", quantity: "3" },
      { product_name_snapshot: "", quantity: 99 },
      { product_name_snapshot: "Unknown", quantity: null },
    ]),
    [
      { name: "Cable", quantity: 5, lines: 2 },
      { name: "Switch", quantity: 4, lines: 1 },
    ]
  );
});

test("counts only inventory rows with known stock and reorder levels", () => {
  assert.equal(
    countLowStockLines([
      { quantity: 2, reorder_level: 2 },
      { quantity: 1, reorder_level: 3 },
      { quantity: 5, reorder_level: 2 },
      { quantity: null, reorder_level: 4 },
      { quantity: 0, reorder_level: null },
    ]),
    2
  );
});
