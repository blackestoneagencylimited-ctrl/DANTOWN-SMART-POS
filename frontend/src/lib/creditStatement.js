const amountOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
};

export function buildCreditStatement(orders = [], payments = []) {
  const ordersById = new Map(orders.map((order) => [order.id, order]));
  const entries = [
    ...orders.map((order) => ({
      id: `sale:${order.id}`,
      createdAt: order.created_at,
      type: "Credit sale",
      reference: order.order_number,
      method: "",
      status: order.payment_status || order.order_status || "",
      debit: amountOrNull(order.total),
      credit: null,
      orderBalance: amountOrNull(order.balance_amount),
    })),
    ...payments.flatMap((payment) => {
      const order = ordersById.get(payment.order_id);
      if (!order) return [];

      return [{
        id: `payment:${payment.id}`,
        createdAt: payment.created_at,
        type: "Payment record",
        reference: order.order_number,
        method: payment.method || "",
        status: payment.status || "",
        debit: null,
        credit: amountOrNull(payment.amount),
        orderBalance: null,
      }];
    }),
  ];

  return entries.sort((left, right) => {
    const leftTime = Date.parse(left.createdAt) || 0;
    const rightTime = Date.parse(right.createdAt) || 0;
    if (leftTime !== rightTime) return leftTime - rightTime;
    if (left.type === right.type) return left.id.localeCompare(right.id);
    return left.type === "Credit sale" ? -1 : 1;
  });
}
