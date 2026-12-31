import { useEffect, useState } from "react";
import { AlertCircle, ArrowUpRight, Package, RefreshCw, ShoppingCart } from "lucide-react";
import { publicSupabase } from "../lib/publicSupabase";
import "./Dashboard.css";

const nairobiDate = (date) => {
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

const getTodayRange = () => {
  const today = nairobiDate(new Date());
  const [year, month, day] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
  const endDate = [
    tomorrow.getUTCFullYear(),
    String(tomorrow.getUTCMonth() + 1).padStart(2, "0"),
    String(tomorrow.getUTCDate()).padStart(2, "0"),
  ].join("-");

  return {
    start: `${today}T00:00:00+03:00`,
    end: `${endDate}T00:00:00+03:00`,
  };
};

async function fetchDashboardData() {
  const { start, end } = getTodayRange();
  const [dailyTransactions, recentTransactions, activeProducts] = await Promise.all([
    publicSupabase
      .from("pos_transactions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", start)
      .lt("created_at", end),
    publicSupabase
      .from("pos_transactions")
      .select("id,created_at,status")
      .order("created_at", { ascending: false })
      .limit(5),
    publicSupabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .eq("status", "ACTIVE"),
  ]);

  const failedQuery = [dailyTransactions, recentTransactions, activeProducts].find(
    (result) => result.error
  );
  if (failedQuery) {
    throw failedQuery.error;
  }

  return {
    transactionsToday: dailyTransactions.count,
    recentTransactions: recentTransactions.data || [],
    activeProducts: activeProducts.count,
  };
}

const formatDate = (value) =>
  new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));

export default function Dashboard({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const nextData = await fetchDashboardData();
        if (!cancelled) {
          setData(nextData);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load live dashboard data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <section className="live-dashboard" aria-label="Business dashboard">
      <div className="live-dashboard-heading">
        <div>
          <h2>Live business data</h2>
          <p>Figures are limited to records available through public read policies.</p>
        </div>
        <button
          className="dashboard-refresh"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setError("");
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
            <span>Check the public read policies for these Supabase tables, then retry.</span>
          </div>
        </div>
      )}

      <div className="dashboard-live-stats">
        <article className="dashboard-live-stat">
          <span>Transactions today</span>
          <div><ShoppingCart size={19} /><strong>{loading ? "…" : data?.transactionsToday ?? "—"}</strong></div>
          <small>Africa/Nairobi business day</small>
        </article>
        <article className="dashboard-live-stat">
          <span>Active catalogue products</span>
          <div><Package size={19} /><strong>{loading ? "…" : data?.activeProducts ?? "—"}</strong></div>
          <small>Active products visible to your account</small>
        </article>
      </div>

      <div className="dashboard-data-note">
        Sales amounts, gross profit, customer totals, and low-stock counts are not shown until
        their source columns and access policies are verified. No sample figures are displayed.
      </div>

      <section className="dashboard-recent">
        <div className="dashboard-recent-heading">
          <div>
            <h3>Recent transactions</h3>
            <p>Transaction identifiers and status only; customer and payment details are not exposed here.</p>
          </div>
          <button className="dashboard-link" onClick={() => onNavigate("Sales History")} type="button">
            Sales history <ArrowUpRight size={15} />
          </button>
        </div>

        {loading ? (
          <div className="dashboard-empty" role="status">Loading recent transactions…</div>
        ) : !error && data?.recentTransactions.length === 0 ? (
          <div className="dashboard-empty">No transactions are visible through public read access.</div>
        ) : !error ? (
          <div className="dashboard-transaction-list">
            {data?.recentTransactions.map((transaction) => (
              <article className="dashboard-transaction" key={transaction.id}>
                <div>
                  <strong>{transaction.id}</strong>
                  <span>{formatDate(transaction.created_at)}</span>
                </div>
                <span className="dashboard-status">{transaction.status || "Status unavailable"}</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">Transaction list unavailable.</div>
        )}
      </section>

      <section className="dashboard-shortcuts" aria-label="Quick actions">
        <button onClick={() => onNavigate("Point of Sale")} type="button">
          <ShoppingCart size={19} />
          <span><strong>Open Point of Sale</strong><small>Start a cart with the live catalogue</small></span>
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => onNavigate("Products & Inventory")} type="button">
          <Package size={19} />
          <span><strong>Browse products</strong><small>View the active product catalogue</small></span>
          <ArrowUpRight size={16} />
        </button>
      </section>
    </section>
  );
}
