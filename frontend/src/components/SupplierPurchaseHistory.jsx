import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { hasAnyPermission } from "../lib/supabaseAccess";
import { fetchAllRows } from "../lib/supabaseRows";
import {
  filterSupplierPurchaseHistory,
  flattenSupplierPurchaseHistory,
  SUPPLIER_HISTORY_READ_PERMISSIONS,
} from "../lib/supplierPurchaseHistory";

const verificationStatuses = [
  "VERIFIED",
  "NEEDS_REVIEW",
  "DATE_MISSING",
  "SUPPLIER_UNMATCHED",
  "TOTAL_UNCLEAR",
];

function recordedAmount(amount, currency) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return "Not recorded";
  }

  return `${currency || "Currency not recorded"} ${String(amount)}`;
}

function recordedDate(date) {
  return date || "Date not recorded";
}

function HistoryAccessNotice({ error }) {
  return (
    <div className="panel module-note" role={error ? "alert" : "status"}>
      <h2>{error ? "Supplier history unavailable" : "Staff access required"}</h2>
      <p>
        {error ||
          "Supplier purchase history is protected by Supabase RLS. This account needs suppliers.read, inventory.read, inventory.adjust, or products.read. Ask an administrator to assign an authorized staff role."}
      </p>
      <p className="muted">
        Historical records are read-only here and do not change stock, payments, or product costs.
      </p>
    </div>
  );
}

export default function SupplierPurchaseHistory({
  search,
  supplierId = "",
  compact = false,
}) {
  const [records, setRecords] = useState([]);
  const [busy, setBusy] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [filters, setFilters] = useState({
    supplierKey: supplierId,
    fromDate: "",
    toDate: "",
    minAmount: "",
    maxAmount: "",
    verificationStatus: "",
  });

  const load = useCallback(async (isActive = () => true) => {
    setBusy(true);
    setLoadError("");

    try {
      const allowedPermissions = await hasAnyPermission(
        supabase,
        SUPPLIER_HISTORY_READ_PERMISSIONS
      );
      if (!isActive()) return;

      if (!allowedPermissions.length) {
        setRecords([]);
        setPermissionDenied(true);
        return;
      }

      const rows = await fetchAllRows(() => {
        let query = supabase
          .from("supplier_purchase_history")
          .select(`
            id,supplier_id,supplier_name_as_written,order_date,recorded_total,
            currency,source_scan,source_page,source_reference,order_description,
            quantity_notes,verification_status,
            supplier_purchase_history_items(
              id,product_id,item_description,quantity,line_total,
              quantity_unit,verification_status
            )
          `);
        if (supplierId) query = query.eq("supplier_id", supplierId);
        return query.order("order_date", { ascending: false, nullsFirst: false });
      });

      if (!isActive()) return;
      const productIds = [
        ...new Set(
          rows.flatMap((record) =>
            (record.supplier_purchase_history_items || [])
              .map((item) => item.product_id)
              .filter(Boolean)
          )
        ),
      ];
      const productLabels = new Map();
      for (let index = 0; index < productIds.length; index += 500) {
        const { data, error } = await supabase.rpc(
          "get_supplier_history_product_labels",
          { p_product_ids: productIds.slice(index, index + 500) }
        );
        if (error) throw error;
        (data || []).forEach((label) => {
          productLabels.set(label.product_id, {
            name: label.product_name,
            sku: label.product_sku,
          });
        });
      }
      if (!isActive()) return;
      setRecords(
        rows.map((record) => ({
          ...record,
          supplier_purchase_history_items: (
            record.supplier_purchase_history_items || []
          ).map((item) => ({
            ...item,
            products: productLabels.get(item.product_id) || null,
          })),
        }))
      );
      setPermissionDenied(false);
    } catch (error) {
      if (isActive()) {
        setLoadError(
        error instanceof Error ? error.message : "Could not load supplier purchase history."
        );
      }
    } finally {
      if (isActive()) setBusy(false);
    }
  }, [supplierId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load(() => active);
    });
    return () => {
      active = false;
    };
  }, [load]);

  const flattenedRows = useMemo(
    () => flattenSupplierPurchaseHistory(records),
    [records]
  );
  const filteredRows = useMemo(
    () =>
      filterSupplierPurchaseHistory(flattenedRows, {
        ...filters,
        supplierKey: supplierId || filters.supplierKey,
        search,
      }),
    [filters, flattenedRows, search, supplierId]
  );
  const supplierOptions = useMemo(() => {
    const options = new Map();
    flattenedRows.forEach((row) => {
      options.set(row.supplierKey, {
        key: row.supplierKey,
        name: row.supplierName,
      });
    });
    return [...options.values()].sort((left, right) =>
      left.name.localeCompare(right.name)
    );
  }, [flattenedRows]);

  if (permissionDenied || loadError) {
    return <HistoryAccessNotice error={loadError} />;
  }

  return (
    <div className={`supplier-history${compact ? " supplier-history-compact" : ""}`}>
      <div className="module-toolbar">
        <div>
          <h2>{compact ? "Purchase history" : "Supplier purchase history"}</h2>
          <p>
            {records.length} historical purchase records · {filteredRows.length} lines shown
          </p>
        </div>
        {!compact && <span className="live-chip">READ ONLY · NO STOCK OR PAYMENTS</span>}
      </div>

      {!compact && (
        <div className="inline-form history-filters" aria-label="Supplier purchase history filters">
          <label>
            Supplier
            <select
              value={filters.supplierKey}
              onChange={(event) =>
                setFilters({ ...filters, supplierKey: event.target.value })
              }
            >
              <option value="">All suppliers</option>
              {supplierOptions.map((supplier) => (
                <option key={supplier.key} value={supplier.key}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Purchase date from
            <input
              type="date"
              value={filters.fromDate}
              onChange={(event) =>
                setFilters({ ...filters, fromDate: event.target.value })
              }
            />
          </label>
          <label>
            Purchase date to
            <input
              type="date"
              value={filters.toDate}
              onChange={(event) =>
                setFilters({ ...filters, toDate: event.target.value })
              }
            />
          </label>
          <label>
            Minimum total
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.minAmount}
              onChange={(event) =>
                setFilters({ ...filters, minAmount: event.target.value })
              }
            />
          </label>
          <label>
            Maximum total
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.maxAmount}
              onChange={(event) =>
                setFilters({ ...filters, maxAmount: event.target.value })
              }
            />
          </label>
          <label>
            Verification
            <select
              value={filters.verificationStatus}
              onChange={(event) =>
                setFilters({ ...filters, verificationStatus: event.target.value })
              }
            >
              <option value="">All verification states</option>
              {verificationStatuses.map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>SUPPLIER</th>
                <th>PURCHASE DATE</th>
                <th>RECORDED TOTAL</th>
                <th>NOTEBOOK / SCAN</th>
                <th>VERIFICATION</th>
                <th>PRODUCT DESCRIPTION</th>
                <th>QUANTITY</th>
                <th>LINE TOTAL</th>
                <th>CALCULATED UNIT COST</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={`${row.historyId}:${row.itemId || "header"}`}>
                  <td>{row.supplierName}</td>
                  <td>{recordedDate(row.orderDate)}</td>
                  <td>{recordedAmount(row.recordedTotal, row.currency)}</td>
                  <td>
                    {row.sourceScan || "Source not recorded"}
                    {row.sourceReference && row.sourceReference !== row.sourceScan && (
                      <small className="sub-cell">{row.sourceReference}</small>
                    )}
                    {row.sourcePage !== null && row.sourcePage !== undefined && (
                      <small className="sub-cell">Page {row.sourcePage}</small>
                    )}
                  </td>
                  <td>
                    <span className={`status ${row.verificationStatus === "VERIFIED" ? "paid" : "pending"}`}>
                      {row.verificationStatus}
                    </span>
                    {row.itemVerificationStatus &&
                      row.itemVerificationStatus !== row.verificationStatus && (
                        <small className="sub-cell">{row.itemVerificationStatus}</small>
                      )}
                  </td>
                  <td>
                    {row.itemDescription || row.orderDescription || "Item description not recorded"}
                    {row.quantityNotes && (
                      <small className="sub-cell">{row.quantityNotes}</small>
                    )}
                    {row.productName && (
                      <small className="sub-cell">
                        Matched: {row.productName}{row.productSku ? ` · ${row.productSku}` : ""}
                      </small>
                    )}
                  </td>
                  <td>
                    {row.quantity === null || row.quantity === undefined
                      ? "Not recorded"
                      : `${row.quantity}${row.quantityUnit ? ` ${row.quantityUnit}` : ""}`}
                  </td>
                  <td>{recordedAmount(row.lineTotal, row.currency)}</td>
                  <td>
                    {recordedAmount(row.calculatedUnitCost, row.currency)}
                    {row.productId && <small className="sub-cell">Linked product cost history</small>}
                  </td>
                </tr>
              ))}
              {!filteredRows.length && (
                <tr>
                  <td colSpan={9} className="empty-cell">
                    {busy
                      ? "Loading supplier purchase history…"
                      : compact
                        ? "No historical purchases are recorded for this supplier."
                        : "No historical purchases match these filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
