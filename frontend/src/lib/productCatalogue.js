export function getProductStockStatus(available, reorderLevel = 0) {
  if (available === undefined || available === null || available === "") {
    return "unknown";
  }

  const quantity = Number(available);
  if (!Number.isFinite(quantity)) return "unknown";
  if (quantity <= 0) return "out";

  const threshold = Number(reorderLevel);
  return Number.isFinite(threshold) && threshold > 0 && quantity <= threshold
    ? "low"
    : "in";
}

export function aggregateInventoryRows(rows) {
  return rows.reduce((totals, row) => {
    const current = totals[row.product_id] || {
      available: 0,
      reorderLevel: 0,
    };
    const available =
      Number(row.quantity || 0) - Number(row.reserved_quantity || 0);

    totals[row.product_id] = {
      available: current.available + Math.max(0, available),
      reorderLevel:
        current.reorderLevel + Math.max(0, Number(row.reorder_level || 0)),
    };
    return totals;
  }, {});
}

export function filterAndSortProducts(
  products,
  {
    search = "",
    categoryId = "all",
    stockStatus = "all",
    sortBy = "name",
    stockByProduct = {},
    recentProductIds = [],
  } = {}
) {
  const term = search.trim().toLowerCase();
  const recentRank = new Map(
    recentProductIds.map((productId, index) => [productId, index])
  );

  const matches = products.filter((product) => {
    const matchesSearch =
      !term ||
      [product.name, product.sku, product.barcode]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    const matchesCategory =
      categoryId === "all" || product.category_id === categoryId;
    const stock = stockByProduct[product.id] || {};
    const matchesStock =
      stockStatus === "all" ||
      getProductStockStatus(stock.available, stock.reorderLevel) === stockStatus;

    return matchesSearch && matchesCategory && matchesStock;
  });

  return matches.sort((left, right) => {
    if (sortBy === "price-low" || sortBy === "price-high") {
      const leftPrice = Number(
        left.promotional_price ?? left.retail_price ?? 0
      );
      const rightPrice = Number(
        right.promotional_price ?? right.retail_price ?? 0
      );
      return sortBy === "price-low"
        ? leftPrice - rightPrice
        : rightPrice - leftPrice;
    }

    if (sortBy === "recent") {
      const leftRank = recentRank.get(left.id) ?? Number.MAX_SAFE_INTEGER;
      const rightRank = recentRank.get(right.id) ?? Number.MAX_SAFE_INTEGER;
      if (leftRank !== rightRank) return leftRank - rightRank;
    }

    return String(left.name || "").localeCompare(String(right.name || ""));
  });
}
