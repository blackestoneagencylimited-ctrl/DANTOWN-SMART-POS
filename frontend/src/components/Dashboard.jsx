import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  CreditCard,
  Bell,
  Package,
  RefreshCw,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";
import { supabase } from "../supabase";
import { fetchAllRows } from "../lib/supabaseRows";
import {
  buildSevenDaySalesTrend,
  countLowStockLines,
  getBusinessDateRanges,
  isCancelledOrder,
  rankRecentProducts,
} from "../lib/businessDashboard";
import "./Dashboard.css";

const money = (value) =>
  `KES ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateTime = (value) =>
  value
    ? new Intl.DateTimeFormat("en-KE", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Nairobi",
      }).format(new Date(value))
    : "—";

const paymentLabel = (method) =>
  String(method || "UNSPECIFIED").replaceAll("_", " ").toLowerCase();

async function fetchDashboardData() {
  const ranges = getBusinessDateRanges();
  const [
    recentPeriodOrders,
    recentOrdersResult,
    customersResult,
    productsResult,
    inventoryRows,
    creditOrders,
    approvalsResult,
    monthlyPayments,
  ] = await Promise.all([
    fetchAllRows(() =>
      supabase
        .from("orders")
        .select(
          "id,order_number,total,created_at,payment_status,order_status,sales_channel,processed_by_staff_name"
        )
        .gte("created_at", ranges.trendStartStart)
        .lt("created_at", ranges.monthEnd)
        .order("created_at", { ascending: false })
    ),
    supabase
      .from("orders")
      .select(
        "id,order_number,total,created_at,payment_status,order_status,sales_channel,processed_by_staff_name,customers(name)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("customers").select("id", { count: "exact", head: true }),
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("status", "ACTIVE"),
    fetchAllRows(() =>
      supabase.from("inventory").select("quantity,reorder_level")
    ),
    fetchAllRows(() =>
      supabase
        .from("orders")
        .select("balance_amount")
        .or("sale_mode.eq.CREDIT,balance_amount.gt.0")
    ),
    supabase
      .from("credit_approval_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
    fetchAllRows(() =>
      supabase
        .from("payments")
        .select("id,method,amount,status,created_at")
        .gte("created_at", ranges.monthStart)
        .lt("created_at", ranges.monthEnd)
        .order("created_at", { ascending: false })
    ),
  ]);

  const failure = [
    recentOrdersResult,
    customersResult,
    productsResult,
    approvalsResult,
  ].find((result) => result.error);
  if (failure) throw failure.error;

  const recentOrders = recentOrdersResult.data || [];
  let topProducts = [];
  let topProductsError = "";
  const recentOrderIds = recentOrders
    .filter((order) => !isCancelledOrder(order))
    .map((order) => order.id);

  if (recentOrderIds.length) {
    try {
      const orderItems = await fetchAllRows(() =>
        supabase
          .from("order_items")
          .select("order_id,product_name_snapshot,quantity")
          .in("order_id", recentOrderIds)
      );
      topProducts = rankRecentProducts(orderItems);
    } catch (error) {
      topProductsError =
        error instanceof Error ? error.message : "Top products could not be loaded.";
    }
  }

  const monthStart = Date.parse(ranges.monthStart);
  const monthEnd = Date.parse(ranges.monthEnd);
  const ordersThisMonth = recentPeriodOrders.filter((order) => {
    const createdAt = Date.parse(order.created_at);
    return createdAt >= monthStart && createdAt < monthEnd;
  });
  const saleOrders = ordersThisMonth.filter((order) => !isCancelledOrder(order));
  const todayStart = Date.parse(ranges.todayStart);
  const tomorrowStart = Date.parse(ranges.tomorrowStart);
  const todayOrders = saleOrders.filter((order) => {
    const createdAt = Date.parse(order.created_at);
    return createdAt >= todayStart && createdAt < tomorrowStart;
  });
  const totalFor = (orders) =>
    orders.reduce((sum, order) => {
      const amount = Number(order.total);
      return Number.isFinite(amount) ? sum + amount : sum;
    }, 0);

  const paymentsByMethod = new Map();
  monthlyPayments.forEach((payment) => {
    const method = String(payment.method || "UNSPECIFIED").toUpperCase();
    const current = paymentsByMethod.get(method) || {
      method,
      amount: 0,
      amountCount: 0,
      count: 0,
    };
    if (payment.amount !== null && payment.amount !== undefined && payment.amount !== "") {
      const amount = Number(payment.amount);
      if (Number.isFinite(amount)) {
        current.amount += amount;
        current.amountCount += 1;
      }
    }
    current.count += 1;
    paymentsByMethod.set(method, current);
  });

  const openOrdersThisMonth = saleOrders.filter((order) =>
    ["PENDING", "PROCESSING"].includes(String(order.order_status || "").toUpperCase())
  ).length;

  return {
    todaySales: totalFor(todayOrders),
    monthSales: totalFor(saleOrders),
    todayOrderCount: todayOrders.length,
    monthOrderCount: saleOrders.length,
    activeCustomers: customersResult.count ?? null,
    activeProducts: productsResult.count ?? null,
    lowStockLines: countLowStockLines(inventoryRows),
    outstandingCredit: creditOrders.reduce((sum, order) => {
      const amount = Number(order.balance_amount);
      return Number.isFinite(amount) && amount > 0 ? sum + amount : sum;
    }, 0),
    pendingCreditApprovals: approvalsResult.count ?? 0,
    openOrdersThisMonth,
    paymentsByMethod: [...paymentsByMethod.values()].sort(
      (left, right) => right.amount - left.amount
    ),
    salesTrend: buildSevenDaySalesTrend(recentPeriodOrders, ranges.today),
    recentOrders: recentOrders.slice(0, 8),
    topProducts,
    topProductsError,
  };
}

export default function Dashboard({ onNavigate, onCountsChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const nextData = await fetchDashboardData();
        if (!active) return;
        setData(nextData);
        setError("");
        onCountsChange?.({
          lowStock: nextData.lowStockLines,
          pendingCreditApprovals: nextData.pendingCreditApprovals,
        });
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load live dashboard data."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [refreshKey, onCountsChange]);

  const statValue = (value) =>
    loading ? "…" : error || data === null ? "—" : value;
  const trendMax = Math.max(1, ...(data?.salesTrend || []).map((day) => day.total));

  return (
    <section className="live-dashboard" aria-label="Business dashboard">
      <div className="live-dashboard-heading">
        <div>
          <h2>Business performance</h2>
          <p>Management overview from records visible to your signed-in account.</p>
        </div>
        <button
          className="dashboard-refresh"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setError("");
            setData(null);
            setRefreshKey((current) => current + 1);
          }}
          type="button"
        >
          <RefreshCw className={loading ? "dashboard-spin" : ""} size={16} />
          Refresh data
        </button>
      </div>

      {error && (
        <div className="dashboard-error" role="alert">
          <AlertCircle size={18} />
          <div>
            <strong>Dashboard data could not be loaded</strong>
            <p>{error}</p>
            <span>Check the signed-in account's read policies for the listed business tables.</span>
          </div>
        </div>
      )}

      <div className="dashboard-live-stats">
        <MetricCard
          icon={CircleDollarSign}
          label="Today's recorded sales"
          value={statValue(data ? money(data.todaySales) : "—")}
          detail={data ? `${data.todayOrderCount} non-cancelled orders · Nairobi business day` : "Live Supabase data"}
        />
        <MetricCard
          icon={BarChart3}
          label="Recorded sales this month"
          value={statValue(data ? money(data.monthSales) : "—")}
          detail={data ? `${data.monthOrderCount} non-cancelled orders` : "Live Supabase data"}
        />
        <MetricCard
          icon={CreditCard}
          label="Outstanding customer credit"
          value={statValue(data ? money(data.outstandingCredit) : "—")}
          detail="Current balances from credit orders"
          alert
        />
        <MetricCard
          icon={Users}
          label="Customers"
          value={statValue(data?.activeCustomers?.toLocaleString() ?? "—")}
          detail="Records visible under current access policies"
        />
        <MetricCard
          icon={Package}
          label="Active products"
          value={statValue(data?.activeProducts?.toLocaleString() ?? "—")}
          detail="Active catalogue records"
        />
        <MetricCard
          icon={AlertCircle}
          label="Low-stock lines"
          value={statValue(data?.lowStockLines ?? "—")}
          detail="Inventory at or below its recorded reorder level"
          alert
        />
        <MetricCard
          icon={ClipboardList}
          label="Open orders this month"
          value={statValue(data?.openOrdersThisMonth ?? "—")}
          detail="Orders with PENDING or PROCESSING status"
        />
        <MetricCard
          icon={Bell}
          label="Credit approvals"
          value={statValue(data?.pendingCreditApprovals ?? "—")}
          detail="Requests currently marked PENDING"
          alert
          onClick={() => onNavigate("Credit Approvals")}
        />
        <MetricCard
          icon={CircleDollarSign}
          label="Gross profit"
          value="Not verified"
          detail="A verified cost basis is not available"
        />
        <MetricCard
          icon={CircleDollarSign}
          label="Operating expenses"
          value="Not verified"
          detail="No confirmed expense source is connected"
        />
        <MetricCard
          icon={BarChart3}
          label="Estimated net profit"
          value="Not verified"
          detail="Requires verified costs and expenses"
        />
        <MetricCard
          icon={Truck}
          label="Supplier balances"
          value="Not verified"
          detail="Supplier invoice/payable source not confirmed"
        />
        <MetricCard
          icon={Package}
          label="Stock valuation"
          value="Not verified"
          detail="Inventory cost basis is not confirmed"
        />
        <MetricCard
          icon={RefreshCw}
          label="Pending refunds"
          value="Not available"
          detail="No verified returns workflow is connected"
        />
      </div>

      <div className="dashboard-unavailable-note">
        <strong>Figures not shown without verified source data:</strong> gross and net profit,
        operating expenses, supplier balances, refunds, and stock valuation. Payment totals below
        are recorded payment rows, not a confirmation of settlement. No sample amounts are used.
      </div>

      <div className="dashboard-panels">
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Sales trend</h3>
              <p>Recorded non-cancelled order totals · last 7 Nairobi business days</p>
            </div>
          </div>
          {loading ? (
            <div className="dashboard-empty" role="status">Loading sales trend…</div>
          ) : error ? (
            <div className="dashboard-empty">Sales trend unavailable.</div>
          ) : (
            <div className="dashboard-trend">
              {data.salesTrend.map((day) => (
                <div className="dashboard-trend-day" key={day.date} title={`${day.date}: ${money(day.total)}`}>
                  <strong>{money(day.total)}</strong>
                  <div className="dashboard-trend-track">
                    <i style={{ height: `${Math.max(3, (day.total / trendMax) * 100)}%` }} />
                  </div>
                  <span>{day.date.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Payment records by method</h3>
              <p>This month · stored amount and method, all stored statuses</p>
            </div>
          </div>
          {loading ? (
            <div className="dashboard-empty" role="status">Loading payment records…</div>
          ) : error ? (
            <div className="dashboard-empty">Payment records unavailable.</div>
          ) : data.paymentsByMethod.length ? (
            <div className="dashboard-payment-list">
              {data.paymentsByMethod.map((payment) => (
                <div key={payment.method}>
                  <span>
                    <b>{paymentLabel(payment.method)}</b>
                    <small>{payment.count} stored records</small>
                  </span>
                  <strong>
                    {payment.amountCount ? money(payment.amount) : "Amount unavailable"}
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">No payment records found this month.</div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Top products</h3>
              <p>Quantity across the latest 100 non-cancelled orders</p>
            </div>
          </div>
          {loading ? (
            <div className="dashboard-empty" role="status">Loading recent product sales…</div>
          ) : error || data.topProductsError ? (
            <div className="dashboard-empty" role={data.topProductsError ? "alert" : undefined}>
              {data.topProductsError || "Product sales unavailable."}
            </div>
          ) : data.topProducts.length ? (
            <div className="dashboard-product-list">
              {data.topProducts.map((product, index) => (
                <div key={product.name}>
                  <span className="dashboard-rank">{index + 1}</span>
                  <span className="dashboard-product-name">{product.name}</span>
                  <strong>{product.quantity.toLocaleString()} units</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty">No product lines are available in recent orders.</div>
          )}
        </section>

        <section className="dashboard-panel dashboard-recent-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Recent orders</h3>
              <p>Most recent order records visible to your account</p>
            </div>
            <button className="dashboard-link" onClick={() => onNavigate("All Orders")} type="button">
              View orders <ArrowUpRight size={15} />
            </button>
          </div>
          {loading ? (
            <div className="dashboard-empty" role="status">Loading recent orders…</div>
          ) : error ? (
            <div className="dashboard-empty">Recent orders unavailable.</div>
          ) : data.recentOrders.length ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>CUSTOMER</th>
                    <th>DATE</th>
                    <th>TOTAL</th>
                    <th>PAYMENT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="order-id">{order.order_number || order.id}</td>
                      <td>{order.customers?.name || "Walk-in"}</td>
                      <td>{dateTime(order.created_at)}</td>
                      <td className="amount">{money(order.total)}</td>
                      <td>{order.payment_status || "—"}</td>
                      <td>{order.order_status || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-empty">No order records are visible.</div>
          )}
        </section>
      </div>

      <section className="dashboard-shortcuts" aria-label="Quick business actions">
        <button onClick={() => onNavigate("Point of Sale")} type="button">
          <ShoppingCart size={19} />
          <span><strong>Open POS / Till</strong><small>Separate quick-sales workspace</small></span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate("Products & Inventory")} type="button">
          <Package size={19} />
          <span><strong>Products & inventory</strong><small>Browse the live catalogue</small></span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate("Suppliers")} type="button">
          <Truck size={19} />
          <span><strong>Suppliers</strong><small>View supplier workspace</small></span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate("Customers")} type="button">
          <Users size={19} />
          <span><strong>Customers & CRM</strong><small>Open customer directory</small></span>
          <ArrowUpRight size={16} />
        </button>
      </section>

      <div className="dashboard-audit-note">
        <Activity size={16} />
        <span>
          Sensitive activity feed is unavailable because an authorized audit-log source has not
          been verified for this project.
        </span>
      </div>
    </section>
  );
}

function MetricCard({ icon: Icon, label, value, detail, alert = false, onClick }) {
  const content = (
    <>
      <div className={`dashboard-metric-icon ${alert ? "alert" : ""}`}><Icon size={18} /></div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </>
  );

  return onClick ? (
    <button className="dashboard-metric dashboard-metric-action" onClick={onClick} type="button">
      {content}
    </button>
  ) : (
    <article className="dashboard-metric">{content}</article>
  );
}
