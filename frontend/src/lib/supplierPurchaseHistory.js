export const SUPPLIER_HISTORY_READ_PERMISSIONS = [
  "suppliers.read",
  "inventory.read",
  "inventory.adjust",
  "products.read",
];

export function calculateHistoricalUnitCost(lineTotal, quantity) {
  if (lineTotal === null || lineTotal === undefined || quantity === null || quantity === undefined) {
    return null;
  }
  if (
    typeof lineTotal === "boolean" ||
    typeof quantity === "boolean" ||
    (typeof lineTotal === "string" && !lineTotal.trim()) ||
    (typeof quantity === "string" && !quantity.trim())
  ) {
    return null;
  }

  const total = Number(lineTotal);
  const units = Number(quantity);
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(units) || units <= 0) {
    return null;
  }

  return total / units;
}

export function flattenSupplierPurchaseHistory(records) {
  return records.flatMap((record) => {
    const supplierName = record.supplier_name_as_written || "Supplier name not recorded";
    const supplierKey = record.supplier_id || `unmatched:${supplierName}`;
    const items = Array.isArray(record.supplier_purchase_history_items)
      ? record.supplier_purchase_history_items
      : [];
    const common = {
      historyId: record.id,
      supplierKey,
      supplierName,
      orderDate: record.order_date || null,
      recordedTotal: record.recorded_total,
      currency: record.currency,
      sourceScan: record.source_scan,
      sourcePage: record.source_page,
      sourceReference: record.source_reference,
      orderDescription: record.order_description,
      quantityNotes: record.quantity_notes,
      verificationStatus: record.verification_status,
    };

    if (!items.length) {
      return [{ ...common, itemId: null }];
    }

    return items.map((item) => ({
      ...common,
      itemId: item.id,
      productId: item.product_id,
      productName: item.products?.name || "",
      productSku: item.products?.sku || "",
      itemDescription: item.item_description,
      quantity: item.quantity,
      quantityUnit: item.quantity_unit,
      lineTotal: item.line_total,
      itemVerificationStatus: item.verification_status,
      calculatedUnitCost: calculateHistoricalUnitCost(item.line_total, item.quantity),
    }));
  });
}

export function filterSupplierPurchaseHistory(rows, filters) {
  const search = (filters.search || "").trim().toLowerCase();
  const minAmount = filters.minAmount === "" ? null : Number(filters.minAmount);
  const maxAmount = filters.maxAmount === "" ? null : Number(filters.maxAmount);

  return rows
    .filter((row) => {
      if (filters.supplierKey && row.supplierKey !== filters.supplierKey) return false;
      if (filters.fromDate && (!row.orderDate || row.orderDate < filters.fromDate)) return false;
      if (filters.toDate && (!row.orderDate || row.orderDate > filters.toDate)) return false;
      if (
        filters.verificationStatus &&
        row.verificationStatus !== filters.verificationStatus &&
        row.itemVerificationStatus !== filters.verificationStatus
      ) {
        return false;
      }

      const amount = row.recordedTotal === null ? null : Number(row.recordedTotal);
      if (minAmount !== null && (!Number.isFinite(amount) || amount < minAmount)) return false;
      if (maxAmount !== null && (!Number.isFinite(amount) || amount > maxAmount)) return false;
      if (!search) return true;

      const searchable = [
        row.supplierName,
        row.sourceScan,
        row.sourceReference,
        row.orderDescription,
        row.quantityNotes,
        row.itemDescription,
        row.productName,
        row.productSku,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(search);
    })
    .sort((left, right) => {
      if (!left.orderDate) return right.orderDate ? 1 : 0;
      if (!right.orderDate) return -1;
      return right.orderDate.localeCompare(left.orderDate);
    });
}
