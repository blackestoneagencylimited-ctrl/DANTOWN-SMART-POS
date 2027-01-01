const dateKeyInNairobi = (date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(date)
    .filter((part) => part.type !== "literal")
    .reduce((result, part) => ({ ...result, [part.type]: part.value }), {});

  return `${parts.year}-${parts.month}-${parts.day}`;
};

const dateKeyFromUtc = (date) =>
  [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");

export function getBusinessDateRanges(now = new Date()) {
  const today = dateKeyInNairobi(now);
  const [year, month, day] = today.split("-").map(Number);
  const todayUtc = new Date(Date.UTC(year, month - 1, day));
  const tomorrowUtc = new Date(todayUtc);
  tomorrowUtc.setUTCDate(tomorrowUtc.getUTCDate() + 1);
  const trendStartUtc = new Date(todayUtc);
  trendStartUtc.setUTCDate(trendStartUtc.getUTCDate() - 6);
  const monthEndUtc = new Date(Date.UTC(year, month, 1));
  const monthEnd = dateKeyFromUtc(monthEndUtc);

  return {
    today,
    todayStart: `${today}T00:00:00+03:00`,
    tomorrowStart: `${dateKeyFromUtc(tomorrowUtc)}T00:00:00+03:00`,
    trendStart: dateKeyFromUtc(trendStartUtc),
    trendStartStart: `${dateKeyFromUtc(trendStartUtc)}T00:00:00+03:00`,
    monthStart: `${year}-${String(month).padStart(2, "0")}-01T00:00:00+03:00`,
    monthEnd: `${monthEnd}T00:00:00+03:00`,
  };
}

export function isCancelledOrder(order) {
  return ["CANCELLED", "CANCELED", "VOID", "VOIDED"].includes(
    String(order?.order_status || "").trim().toUpperCase()
  );
}

export function buildSevenDaySalesTrend(orders, todayKey) {
  const today = new Date(`${todayKey}T00:00:00Z`);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - (6 - index));
    const key = dateKeyFromUtc(day);
    return { date: key, total: 0 };
  });
  const totalsByDate = new Map(days.map((day) => [day.date, day.total]));

  orders.forEach((order) => {
    if (!order.created_at || isCancelledOrder(order)) return;
    const key = dateKeyInNairobi(new Date(order.created_at));
    if (!totalsByDate.has(key)) return;
    const amount = Number(order.total);
    if (Number.isFinite(amount)) {
      totalsByDate.set(key, totalsByDate.get(key) + amount);
    }
  });

  return days.map((day) => ({ ...day, total: totalsByDate.get(day.date) }));
}

export function rankRecentProducts(orderItems, limit = 5) {
  const totals = new Map();

  orderItems.forEach((item) => {
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) return;

    const name = String(item.product_name_snapshot || "").trim();
    if (!name) return;

    const current = totals.get(name) || { name, quantity: 0, lines: 0 };
    current.quantity += quantity;
    current.lines += 1;
    totals.set(name, current);
  });

  return [...totals.values()]
    .sort((left, right) => right.quantity - left.quantity || left.name.localeCompare(right.name))
    .slice(0, limit);
}

export function countLowStockLines(inventory) {
  return inventory.filter((item) => {
    if (item.quantity === null || item.quantity === undefined ||
        item.reorder_level === null || item.reorder_level === undefined) {
      return false;
    }
    const quantity = Number(item.quantity);
    const reorderLevel = Number(item.reorder_level);
    return Number.isFinite(quantity) && Number.isFinite(reorderLevel) && quantity <= reorderLevel;
  }).length;
}
