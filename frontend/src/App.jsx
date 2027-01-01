import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight, Bell, Boxes, Check, ChevronDown, LogOut, Menu,
  Palette, Plus, Search, ShoppingCart, SlidersHorizontal, X,
} from 'lucide-react';
import { themes } from './themes/themes';
import { applyTheme, loadSavedTheme } from './themes/applyThemes';
import { isSupabaseConfigured, supabase } from './supabase';
import Dashboard from './components/Dashboard';
import CreditCustomers from './components/CreditCustomers';
import SupplierPurchaseHistory from './components/SupplierPurchaseHistory';
import ProductCatalogue from './components/ProductCatalogue';
import { hasAnyPermission, hasPermission } from './lib/supabaseAccess';
import { fetchAllRows } from './lib/supabaseRows';
import { aggregateInventoryRows } from './lib/productCatalogue';
import { calculateHistoricalUnitCost, SUPPLIER_HISTORY_READ_PERMISSIONS } from './lib/supplierPurchaseHistory';
import {
  DEFAULT_UI_PREFERENCES,
  normalizeUiPreferences,
} from './lib/uiPreferences';
import { businessNavigation, businessNavigationItems } from './businessNavigation';
import './App.css';
import './workspace.css';
import './responsive.css';

const money = (n) => `KES ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTime = (v) => v ? new Date(v).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const makeOrderNo = () => `DT-POS-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;

function Login({ initialError = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) setError(authError.message);
    } catch (authError) {
      setError(
        authError instanceof Error ? authError.message : "Sign-in failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-icon login-mark">D</div>
        <p className="eyebrow">DANTOWN ELECTRICAL KITALE</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to your business workspace.</p>
        <label>
          Email address
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
          />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="primary-button full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in securely"}
        </button>
        <small>BRINGING YOUR WORLD TO LIFE</small>
      </form>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [activePage, setActivePage] = useState("Dashboard");
  const [activeNavId, setActiveNavId] = useState(businessNavigation[0].items[0].id);
  const [expandedNavGroups, setExpandedNavGroups] = useState(
    () => new Set(["dashboard", "sales"])
  );
  const [navigationSearch, setNavigationSearch] = useState("");
  const [navCounts, setNavCounts] = useState({});
  const [selectedTheme, setSelectedTheme] = useState(
    localStorage.getItem("dantown-theme") || "blueSpirit"
  );
  const [themeOpen, setThemeOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [uiPreferences, setUiPreferences] = useState(() => ({
    ...DEFAULT_UI_PREFERENCES,
    sidebarOpen: window.innerWidth > 900,
  }));
  const [preferencesLoadedFor, setPreferencesLoadedFor] = useState("");
  const sidebarOpen = uiPreferences.sidebarOpen;
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState(null);
  const [toast, setToast] = useState("");
  const [authError, setAuthError] = useState("");
  const notify = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4000);
  }, []);
  const updateUIPreferences = useCallback((updates) => {
    setUiPreferences((current) => ({ ...current, ...updates }));
  }, []);
  const setSidebarOpen = useCallback((next) => {
    setUiPreferences((current) => ({
      ...current,
      sidebarOpen:
        typeof next === "function" ? next(current.sidebarOpen) : next,
    }));
  }, []);

  useEffect(() => {
    loadSavedTheme();
    if (!isSupabaseConfigured) return;
    let active = true;
    const initializeSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active) setSession(data.session);
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : "Could not restore session."
          );
        }
      } finally {
        if (active) setAuthReady(true);
      }
    };
    void initializeSession();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, next) => setSession(next)
    );
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return undefined;

    let saved = null;
    try {
      const stored = localStorage.getItem(`dantown-pos-ui:v1:${userId}`);
      saved = stored ? JSON.parse(stored) : null;
    } catch (error) {
      const message = error instanceof Error ? error.message : "browser storage error";
      queueMicrotask(() =>
        notify(`Saved layout preferences could not be read: ${message}`)
      );
    }

    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setUiPreferences(
        normalizeUiPreferences(saved, window.innerWidth > 900)
      );
      setPreferencesLoadedFor(userId);
    });
    return () => {
      active = false;
    };
  }, [session?.user?.id, notify]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || preferencesLoadedFor !== userId) return;

    try {
      localStorage.setItem(
        `dantown-pos-ui:v1:${userId}`,
        JSON.stringify(uiPreferences)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "browser storage error";
      queueMicrotask(() =>
        notify(`Layout preferences could not be saved: ${message}`)
      );
    }
  }, [session?.user?.id, preferencesLoadedFor, uiPreferences, notify]);

  useEffect(() => {
    if (!session?.user) return undefined;
    let active = true;
    void supabase
      .from("profiles")
      .select("full_name,phone,status")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setProfile(data);
      })
      .catch((error) => {
        if (active) {
          notify(`User profile could not be loaded: ${error.message || "database error"}`);
        }
      });
    return () => {
      active = false;
    };
  }, [session, notify]);

  const activeNavItem = businessNavigationItems.find((item) => item.id === activeNavId);
  const activeRoute = activeNavItem?.route || activePage;
  const activePageTitle = activeNavItem?.label || activePage;
  const filteredNavigation = useMemo(() => {
    const query = navigationSearch.trim().toLowerCase();
    if (!query) return businessNavigation;

    return businessNavigation.flatMap((group) => {
      const groupMatches = group.title.toLowerCase().includes(query);
      const items = group.items.filter(
        (item) => groupMatches || item.label.toLowerCase().includes(query)
      );
      return items.length ? [{ ...group, items }] : [];
    });
  }, [navigationSearch]);

  const navigateToRoute = useCallback((route) => {
    const item = businessNavigationItems.find((entry) => entry.route === route);
    setActivePage(route);
    setActiveNavId(item?.id || route);
    if (item) {
      setExpandedNavGroups((current) => new Set([...current, item.groupId]));
    }
    if (window.innerWidth <= 700) setSidebarOpen(false);
  }, [setSidebarOpen]);

  const selectNavigationItem = (item) => {
    setActivePage(item.route);
    setActiveNavId(item.id);
    setExpandedNavGroups((current) => new Set([...current, item.groupId]));
    if (window.innerWidth <= 700) setSidebarOpen(false);
  };

  const toggleNavigationGroup = (groupId) => {
    setExpandedNavGroups((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const changeTheme = (id) => {
    applyTheme(id);
    setSelectedTheme(id);
    localStorage.setItem("dantown-theme", id);
    setThemeOpen(false);
  };

  if (!isSupabaseConfigured) return <div className="setup-screen"><h1>DANTOWN Smart POS</h1><p>Supabase connection settings are missing.</p><p>Create <code>frontend/.env</code> using the supplied <code>.env.example</code>, then restart the app.</p></div>;
  if (!authReady) return <div className="loading-screen">Loading DANTOWN workspace…</div>;
  if (!session) return <Login initialError={authError} />;
  const user = session.user;
  const salesOptions = {
    "All Orders": { salesChannel: "", statusFilter: "" },
    "Pending Orders": { salesChannel: "", statusFilter: "PENDING" },
    Processing: { salesChannel: "", statusFilter: "PROCESSING" },
    Completed: { salesChannel: "", statusFilter: "COMPLETED" },
    Cancelled: { salesChannel: "", statusFilter: "CANCELLED" },
    "POS Sales": { salesChannel: "POS", statusFilter: "" },
    "Sales History": { salesChannel: "POS", statusFilter: "" },
  };

  return (
    <div className="app-shell" data-table-density={uiPreferences.tableDensity}>
      <aside className={`sidebar ${sidebarOpen ? "" : "sidebar-closed"}`}>
        <div className="brand">
          <div className="brand-icon">D</div>
          <div className="brand-text"><h2>DANTOWN</h2><span>SMART BUSINESS</span></div>
        </div>
        <div className="store-label">
          <span className="online-dot" /> MAIN BRANCH <ChevronDown size={15} />
        </div>
        <button
          className="sidebar-pos-button"
          onClick={() => navigateToRoute("Point of Sale")}
          type="button"
        >
          <ShoppingCart size={17} />
          <span>Open POS / Till</span>
          <ArrowUpRight size={15} />
        </button>
        <label className="navigation-search">
          <Search size={15} />
          <input
            aria-label="Search business navigation"
            value={navigationSearch}
            onChange={(event) => setNavigationSearch(event.target.value)}
            placeholder="Find a section"
          />
        </label>
        <nav className="navigation" aria-label="Business navigation">
          {filteredNavigation.map((group) => {
            const GroupIcon = group.icon;
            const expanded =
              Boolean(navigationSearch.trim()) || expandedNavGroups.has(group.id);
            const count = group.items.reduce((sum, item) => {
              const value = Number(navCounts[item.badgeKey]);
              return sum + (item.badgeKey && Number.isFinite(value) ? value : 0);
            }, 0);
            return (
              <section className="nav-group" key={group.id}>
                <button
                  className="nav-heading-toggle"
                  aria-expanded={expanded}
                  aria-controls={`nav-submenu-${group.id}`}
                  onClick={() => toggleNavigationGroup(group.id)}
                  type="button"
                >
                  <GroupIcon size={16} />
                  <span>{group.title}</span>
                  {count > 0 && <small className="nav-heading-count">{count}</small>}
                  <ChevronDown className={expanded ? "expanded" : ""} size={14} />
                </button>
                {expanded && (
                  <div className="nav-submenu" id={`nav-submenu-${group.id}`}>
                    {group.items.map((item) => {
                      const badge = item.badgeKey ? navCounts[item.badgeKey] : null;
                      return (
                        <button
                          key={item.id}
                          className={`nav-item ${activeNavId === item.id ? "active" : ""}`}
                          onClick={() => selectNavigationItem(item)}
                          type="button"
                        >
                          <span className="nav-item-dot" />
                          <span>{item.label}</span>
                          {Number(badge) > 0 && (
                            <small className="nav-count">{Number(badge) > 99 ? "99+" : badge}</small>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          {!filteredNavigation.length && (
            <p className="navigation-empty">No matching business sections.</p>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon">?</div>
            <div><strong>DANTOWN Support</strong><span>Business workspace</span></div>
          </div>
          <button className="logout-button" onClick={() => void supabase.auth.signOut()} type="button">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close business navigation"
          onClick={() => setSidebarOpen(false)}
          type="button"
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(!sidebarOpen)}
              type="button"
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span><span>/</span><strong>{activePageTitle}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <div className="search-box">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search this module…"
                aria-label={`Search ${activePageTitle}`}
              />
            </div>
            <div className="theme-wrapper">
              <button
                className="icon-button"
                aria-label="Change appearance theme"
                onClick={() => setThemeOpen(!themeOpen)}
                type="button"
              >
                <Palette size={19} />
              </button>
              {themeOpen && (
                <div className="theme-dropdown">
                  <h3>Appearance</h3>
                  <p>Choose your DANTOWN theme</p>
                  {Object.entries(themes).map(([id, theme]) => (
                    <button
                      key={id}
                      className={`theme-option ${selectedTheme === id ? "theme-selected" : ""}`}
                      onClick={() => changeTheme(id)}
                      type="button"
                    >
                      <span className="theme-swatches">
                        {Object.values(theme.colors).slice(0, 4).map((color, index) => (
                          <i key={index} style={{ background: color }} />
                        ))}
                      </span>
                      {theme.name}{selectedTheme === id && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="layout-preferences-wrapper">
              <button
                className="icon-button"
                aria-label="Workspace layout preferences"
                aria-expanded={preferencesOpen}
                onClick={() => setPreferencesOpen((open) => !open)}
                type="button"
              >
                <SlidersHorizontal size={18} />
              </button>
              {preferencesOpen && (
                <div className="layout-preferences-menu">
                  <h3>Workspace layout</h3>
                  <label>
                    Table density
                    <select
                      value={uiPreferences.tableDensity}
                      onChange={(event) =>
                        updateUIPreferences({ tableDensity: event.target.value })
                      }
                    >
                      <option value="comfortable">Comfortable</option>
                      <option value="compact">Compact</option>
                    </select>
                  </label>
                  <label>
                    Navigation panel
                    <select
                      value={sidebarOpen ? "expanded" : "collapsed"}
                      onChange={(event) =>
                        setSidebarOpen(event.target.value === "expanded")
                      }
                    >
                      <option value="expanded">Expanded</option>
                      <option value="collapsed">Collapsed</option>
                    </select>
                  </label>
                </div>
              )}
            </div>
            <button
              className="icon-button notification-button"
              title="Open notifications and approvals"
              aria-label="Open notifications and approvals"
              onClick={() => navigateToRoute("Orders Notifications")}
              type="button"
            >
              <Bell size={19} />
              {Number(navCounts.pendingCreditApprovals) > 0 && (
                <span className="topbar-notification-count">
                  {navCounts.pendingCreditApprovals > 99 ? "99+" : navCounts.pendingCreditApprovals}
                </span>
              )}
            </button>
            <div className="user-profile">
              <div className="avatar">{(profile?.full_name || user.email || "AD").slice(0, 2).toUpperCase()}</div>
              <div className="user-info">
                <strong>{profile?.full_name || user.email}</strong>
                <span>{profile?.status || "Signed in"}</span>
              </div>
              <ChevronDown size={16} />
            </div>
          </div>
        </header>
        <div className="page-content">
          <div className="welcome-section">
            <div>
              <p className="welcome-date">DANTOWN ELECTRICAL KITALE · LIVE WORKSPACE</p>
              <h1>{activeRoute === "Dashboard" ? "Business management centre" : activePageTitle}</h1>
              <p className="welcome-subtitle">
                BRINGING YOUR WORLD TO LIFE — management and till workspaces stay separate.
              </p>
            </div>
            {activeRoute === "Point of Sale" && <span className="live-chip"><i /> LIVE REGISTER</span>}
          </div>
          {activeRoute === "Dashboard" ? (
            <Dashboard onNavigate={navigateToRoute} onCountsChange={setNavCounts} />
          ) : activeRoute === "Point of Sale" ? (
            <POS
              user={user}
              profile={profile}
              notify={notify}
              preferences={uiPreferences}
              onPreferencesChange={updateUIPreferences}
            />
          ) : activeRoute === "Products & Inventory" ? (
            <Products search={search} notify={notify} />
          ) : ["Suppliers", "Supplier Profiles"].includes(activeRoute) ? (
            <Suppliers search={search} notify={notify} />
          ) : activeRoute === "Supplier Purchase History" ? (
            <SupplierPurchaseHistory search={search} />
          ) : activeRoute === "Customers" ? (
            <Customers search={search} notify={notify} />
          ) : ["Credit Customers", "Credit Approvals"].includes(activeRoute) ? (
            <CreditCustomers search={search} notify={notify} />
          ) : salesOptions[activeRoute] ? (
            <Sales
              search={search}
              heading={activePageTitle}
              salesChannel={salesOptions[activeRoute].salesChannel}
              statusFilter={salesOptions[activeRoute].statusFilter}
            />
          ) : ["Purchases", "Purchase Orders"].includes(activeRoute) ? (
            <Purchases search={search} />
          ) : (
            <ModuleInfo name={activePageTitle} />
          )}
        </div>
      </main>
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
    </div>
  );
}

function EmptyRow({cols,text}){return <tr><td colSpan={cols} className="empty-cell">{text}</td></tr>}

function POS({
  user,
  profile,
  notify,
  preferences,
  onPreferencesChange,
}) {
  const [products, setProducts] = useState([]);
  const [stockByProduct, setStockByProduct] = useState({});
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState("");
  const [method, setMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orderNumber, setOrderNumber] = useState(makeOrderNo);

  const loadInventory = useCallback(async () => {
    const rows = await fetchAllRows(() =>
      supabase
        .from("inventory")
        .select("product_id,quantity,reserved_quantity,reorder_level,warehouse_id")
    );
    return aggregateInventoryRows(rows);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [productRows, inventoryRows, categoryResult, customerResult] =
          await Promise.all([
            fetchAllRows(() =>
              supabase
                .from("products")
                .select(
                  "id,name,sku,barcode,retail_price,promotional_price,vat_rate,minimum_selling_price,unit_of_measure,category_id"
                )
                .eq("is_active", true)
                .eq("status", "ACTIVE")
                .order("name")
            ),
            loadInventory(),
            supabase
              .from("categories")
              .select("id,name")
              .eq("is_active", true)
              .order("name"),
            supabase
              .from("customers")
              .select("id,name,phone")
              .eq("status", "ACTIVE")
              .order("name")
              .limit(500),
          ]);
        if (!active) return;
        setProducts(productRows);
        setStockByProduct(inventoryRows);
        if (categoryResult.error) {
          notify(`Product categories unavailable: ${categoryResult.error.message}`);
        } else {
          setCategories(categoryResult.data || []);
        }
        if (customerResult.error) {
          notify(`Customer list unavailable: ${customerResult.error.message}`);
        } else {
          setCustomers(customerResult.data || []);
        }

      } catch (error) {
        if (active) {
          notify(
            error instanceof Error
              ? error.message
              : "Could not load POS catalogue and stock."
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
  }, [loadInventory, notify]);

  const loadRecentProductIds = useCallback(async () => {
    const rows = await fetchAllRows(() =>
      supabase
        .from("products")
        .select("id,created_at")
        .eq("is_active", true)
        .eq("status", "ACTIVE")
        .order("created_at", { ascending: false })
    );
    return rows.map((row) => row.id);
  }, []);

  const loadProductImages = useCallback(async (productIds) => {
    if (!productIds.length) return {};
    const { data, error } = await supabase
      .from("product_images")
      .select("product_id,image_url,is_primary,sort_order")
      .in("product_id", productIds)
      .order("is_primary", { ascending: false })
      .order("sort_order");
    if (error) throw error;

    const images = {};
    (data || []).forEach((image) => {
      if (image.image_url && !images[image.product_id]) {
        images[image.product_id] = image.image_url;
      }
    });
    return images;
  }, []);

  const add = useCallback(
    (product) => {
      const available = Number(stockByProduct[product.id]?.available || 0);
      if (available < 1) {
        notify("No available stock for this product.");
        return;
      }
      setCart((current) => {
        const found = current.find((item) => item.id === product.id);
        if (found) {
          if (found.qty + 1 > available) {
            notify("Quantity exceeds available stock.");
            return current;
          }
          return current.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item
          );
        }
        return [
          ...current,
          {
            ...product,
            qty: 1,
            price: Number(
              product.promotional_price ?? product.retail_price ?? 0
            ),
          },
        ];
      });
    },
    [notify, stockByProduct]
  );

  const subtotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0);
  const vat = cart.reduce(
    (sum, item) =>
      sum + item.qty * item.price * Number(item.vat_rate || 0) / 100,
    0
  );
  const total = subtotal + vat;
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  async function checkout() {
    if (!cart.length || busy || loading) return;
    if (method !== "CASH" && (!paymentVerified || !paymentReference.trim())) {
      notify("Verify the payment and enter its reference before completing this sale.");
      return;
    }
    for (const item of cart) {
      const available = Number(stockByProduct[item.id]?.available || 0);
      if (item.qty > available) {
        notify(`Insufficient available stock for ${item.name}.`);
        return;
      }
      if (item.price < Number(item.minimum_selling_price || 0)) {
        notify(`Price below minimum for ${item.name}. Manager approval required.`);
        return;
      }
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.rpc(
        "complete_pos_sale_authorized",
        {
          sale_order_number: orderNumber,
          sale_customer_id: customer || null,
          sale_staff_user_id: user.id,
          sale_staff_name: profile?.full_name || user.email,
          sale_staff_role: "POS STAFF",
          sale_items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.qty,
            unit_price: Number(item.price.toFixed(2)),
            discount: 0,
          })),
          sale_payment_method: method,
          sale_payment_reference: paymentReference.trim() || null,
          sale_payment_manually_confirmed:
            method === "CASH" || paymentVerified,
          sale_mode: "PAID",
          sale_due_date: null,
          sale_deposit_amount: 0,
        }
      );
      if (error) throw error;

      notify(`Sale ${data?.order_number || "completed"} saved successfully.`);
      setCart([]);
      setCustomer("");
      setPaymentReference("");
      setPaymentVerified(false);
      setOrderNumber(makeOrderNo());
      try {
        setStockByProduct(await loadInventory());
      } catch (error) {
        notify(
          `Sale saved, but stock could not be refreshed: ${
            error instanceof Error ? error.message : "inventory query failed"
          }`
        );
      }
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not complete the sale. Keep this cart and check the sales ledger before retrying."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pos-workspace">
      <div className="pos-layout">
        <section className="pos-catalog" aria-label="Live product catalogue">
          <ProductCatalogue
            products={products}
            stockByProduct={stockByProduct}
            categories={categories}
            loading={loading}
            preferences={preferences}
            onPreferencesChange={onPreferencesChange}
            onAdd={add}
            formatMoney={money}
            onLoadRecent={loadRecentProductIds}
            onLoadImages={loadProductImages}
            onError={notify}
          />
        </section>
        <aside className="cart-panel" id="pos-cart-panel" aria-label="Current sale">
          <div className="cart-heading">
            <div>
              <h2>Current Sale</h2>
              <p>{itemCount} items · {cart.length} product lines</p>
            </div>
            <button
              className="icon-button"
              onClick={() => setCart([])}
              title="Clear cart"
              aria-label="Clear cart"
              type="button"
              disabled={busy || !cart.length}
            >
              <X size={18} />
            </button>
          </div>
          <label>
            Customer
            <select
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
            >
              <option value="">Walk-in customer</option>
              {customers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}{item.phone ? ` · ${item.phone}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="cart-lines">
            {cart.map((item) => (
              <div className="cart-line" key={item.id}>
                <div className="cart-line-main">
                  <strong>{item.name}</strong>
                  <small>{money(item.price)} each</small>
                </div>
                <div className="qty-control" aria-label={`${item.name} quantity`}>
                  <button
                    type="button"
                    aria-label={`Remove one ${item.name}`}
                    onClick={() =>
                      setCart((current) =>
                        current
                          .map((row) =>
                            row.id === item.id
                              ? { ...row, qty: row.qty - 1 }
                              : row
                          )
                          .filter((row) => row.qty > 0)
                      )
                    }
                  >
                    −
                  </button>
                  <span>{item.qty}</span>
                  <button
                    type="button"
                    aria-label={`Add one ${item.name}`}
                    onClick={() =>
                      setCart((current) =>
                        current.map((row) =>
                          row.id === item.id &&
                          row.qty < Number(stockByProduct[row.id]?.available || 0)
                            ? { ...row, qty: row.qty + 1 }
                            : row
                        )
                      )
                    }
                  >
                    +
                  </button>
                </div>
                <b>{money(item.qty * item.price)}</b>
              </div>
            ))}
            {!cart.length && (
              <div className="cart-empty">
                <ShoppingCart size={32} />
                <strong>Your cart is empty</strong>
                <span>Select products to start a sale.</span>
              </div>
            )}
          </div>
          <label>
            Payment method
            <select
              value={method}
              onChange={(event) => {
                setMethod(event.target.value);
                setPaymentVerified(false);
              }}
            >
              <option value="CASH">Cash</option>
              <option value="MPESA">M-Pesa</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
            </select>
          </label>
          {method !== "CASH" && (
            <>
              <label>
                Payment reference
                <input
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                  placeholder="M-Pesa code / bank reference"
                />
              </label>
              <label className="verify-payment">
                <input
                  type="checkbox"
                  checked={paymentVerified}
                  onChange={(event) =>
                    setPaymentVerified(event.target.checked)
                  }
                />
                I have independently verified that payment was received.
              </label>
            </>
          )}
          <div className="totals">
            <div>
              <span>Subtotal</span>
              <b>{money(subtotal)}</b>
            </div>
            <div>
              <span>VAT (product rates)</span>
              <b>{money(vat)}</b>
            </div>
            <div className="grand-total">
              <span>Total due</span>
              <strong>{money(total)}</strong>
            </div>
          </div>
          <button
            className="primary-button full"
            disabled={!cart.length || busy || loading}
            onClick={checkout}
            type="button"
          >
            {busy ? "Processing sale..." : `Complete Sale · ${money(total)}`}
          </button>
          <small className="checkout-note">
            Sale processing validates stock and records order, items, payment,
            and inventory movements through the existing database transaction.
          </small>
        </aside>
      </div>
      <button
        className="pos-mobile-cart"
        type="button"
        onClick={() =>
          document
            .getElementById("pos-cart-panel")
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      >
        <ShoppingCart size={18} aria-hidden="true" />
        <span>View cart ({itemCount})</span>
        <strong>{money(total)}</strong>
      </button>
    </div>
  );
}

function Products({ search, notify }) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [historyByProduct, setHistoryByProduct] = useState({});
  const [historyError, setHistoryError] = useState("");
  const [costChangesByProduct, setCostChangesByProduct] = useState({});
  const [priceHistoryError, setPriceHistoryError] = useState("");
  const [selectedCostProductId, setSelectedCostProductId] = useState("");
  const [categories, setCategories] = useState([]);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    name: "",
    sku: "",
    retail_price: "",
    cost_price: "",
    category_id: "",
  });

  const load = useCallback(async () => {
    try {
      const [products, categoryResult] = await Promise.all([
        fetchAllRows(() =>
          supabase
            .from("products")
            .select(
              "id,name,sku,barcode,retail_price,cost_price,status,is_active,category_id,categories(name)"
            )
            .order("name")
        ),
        supabase
          .from("categories")
          .select("id,name")
          .eq("is_active", true)
          .order("name"),
      ]);
      if (categoryResult.error) throw categoryResult.error;
      setRows(products);
      setCategories(categoryResult.data || []);
      setLoadError("");

      try {
        const allowedPermissions = await hasAnyPermission(
          supabase,
          SUPPLIER_HISTORY_READ_PERMISSIONS
        );
        if (!allowedPermissions.length) {
          setHistoryByProduct({});
          setHistoryError(
            "Historical buying prices require inventory.read, inventory.adjust, or products.read."
          );
        } else {
          const items = await fetchAllRows(() =>
            supabase
              .from("supplier_purchase_history_items")
              .select(`
                id,product_id,item_description,quantity,line_total,quantity_unit,
                verification_status,
                supplier_purchase_history!inner(
                  order_date,supplier_name_as_written,currency,verification_status
                )
              `)
              .not("product_id", "is", null)
              .order("created_at", { ascending: false })
          );
          const grouped = {};
          items.forEach((item) => {
            const parent = item.supplier_purchase_history;
            const historyItem = {
              id: item.id,
              description: item.item_description,
              quantity: item.quantity,
              quantityUnit: item.quantity_unit,
              lineTotal: item.line_total,
              unitCost: calculateHistoricalUnitCost(item.line_total, item.quantity),
              verificationStatus: item.verification_status,
              orderDate: parent?.order_date || null,
              supplierName: parent?.supplier_name_as_written || "Supplier name not recorded",
              currency: parent?.currency,
            };
            grouped[item.product_id] = [...(grouped[item.product_id] || []), historyItem];
          });
          Object.values(grouped).forEach((history) =>
            history.sort((left, right) =>
              (right.orderDate || "").localeCompare(left.orderDate || "")
            )
          );
          setHistoryByProduct(grouped);
          setHistoryError("");
        }
      } catch (historyLoadError) {
        setHistoryByProduct({});
        setHistoryError(
          historyLoadError instanceof Error
            ? historyLoadError.message
            : "Could not load historical buying prices."
        );
      }

      try {
        const canReadCostChanges = await hasPermission(supabase, "pricing.read");
        if (!canReadCostChanges) {
          setCostChangesByProduct({});
          setPriceHistoryError(
            "Approved product cost changes require the existing pricing.read permission."
          );
        } else {
          const changes = await fetchAllRows(() =>
            supabase
              .from("price_history")
              .select("id,product_id,old_price,new_price,reason,source,created_at")
              .eq("price_type", "COST")
              .order("created_at", { ascending: false })
          );
          const grouped = {};
          changes.forEach((change) => {
            grouped[change.product_id] = [
              ...(grouped[change.product_id] || []),
              change,
            ];
          });
          setCostChangesByProduct(grouped);
          setPriceHistoryError("");
        }
      } catch (costHistoryLoadError) {
        setCostChangesByProduct({});
        setPriceHistoryError(
          costHistoryLoadError instanceof Error
            ? costHistoryLoadError.message
            : "Could not load approved product cost changes."
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not load products.";
      setLoadError(message);
      notify(message);
    } finally {
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const filtered = rows.filter((product) =>
    `${product.name} ${product.sku} ${product.barcode || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const productPageSize = 50;
  const productPageCount = Math.max(
    1,
    Math.ceil(filtered.length / productPageSize)
  );
  const currentProductPage = Math.min(page, productPageCount);
  const pageRows = filtered.slice(
    (currentProductPage - 1) * productPageSize,
    currentProductPage * productPageSize
  );
  const selectedCostProduct = rows.find(
    (product) => product.id === selectedCostProductId
  );
  const selectedCostHistory = historyByProduct[selectedCostProductId] || [];
  const selectedCostChanges = costChangesByProduct[selectedCostProductId] || [];

  async function save(event) {
    event.preventDefault();
    const name = form.name.trim();
    const sku = form.sku.trim();
    const retailPrice = Number(form.retail_price);
    const costPrice = Number(form.cost_price);
    if (
      !name ||
      !sku ||
      !form.retail_price.trim() ||
      !form.cost_price.trim() ||
      !Number.isFinite(retailPrice) ||
      !Number.isFinite(costPrice)
    ) {
      notify("Enter a product name, SKU, retail price, and cost price.");
      return;
    }
    if (
      rows.some(
        (product) => product.sku?.trim().toLowerCase() === sku.toLowerCase()
      )
    ) {
      notify("That SKU already exists in the visible product catalogue.");
      return;
    }

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    try {
      const { error } = await supabase.from("products").insert({
        name,
        sku,
        category_id: form.category_id || null,
        slug,
        retail_price: retailPrice,
        cost_price: costPrice,
        status: "DRAFT",
        is_active: false,
      });
      if (error) throw error;
      notify("Product saved as draft. Activate it after review.");
      setShow(false);
      setForm({
        name: "",
        sku: "",
        retail_price: "",
        cost_price: "",
        category_id: "",
      });
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save the product.");
    }
  }

  return (
    <>
      <div className="module-toolbar">
        <div>
          <h2>Product catalogue</h2>
          <p>Live records from your existing catalogue.</p>
        </div>
        <button className="primary-button" onClick={() => setShow(!show)}>
          <Plus size={17} /> Add product
        </button>
      </div>
      {show && (
        <form className="inline-form" onSubmit={save}>
          <input
            required
            placeholder="Product name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            required
            placeholder="Unique SKU"
            value={form.sku}
            onChange={(event) => setForm({ ...form, sku: event.target.value })}
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            placeholder="Retail price"
            value={form.retail_price}
            onChange={(event) =>
              setForm({ ...form, retail_price: event.target.value })
            }
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            placeholder="Cost price"
            value={form.cost_price}
            onChange={(event) =>
              setForm({ ...form, cost_price: event.target.value })
            }
          />
          <select
            value={form.category_id}
            onChange={(event) =>
              setForm({ ...form, category_id: event.target.value })
            }
          >
            <option value="">Category (optional)</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <button className="primary-button">Save draft</button>
        </form>
      )}
      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>SKU / BARCODE</th>
                <th>CATEGORY</th>
                <th>COST</th>
                <th>BUYING HISTORY</th>
                <th>RETAIL</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                  </td>
                  <td>
                    {product.sku}
                    <small className="sub-cell">
                      {product.barcode || "No barcode"}
                    </small>
                  </td>
                  <td>{product.categories?.name || "—"}</td>
                  <td>{money(product.cost_price)}</td>
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setSelectedCostProductId((current) =>
                          current === product.id ? "" : product.id
                        )
                      }
                    >
                      {historyByProduct[product.id]?.length
                        ? `${historyByProduct[product.id].length} recorded`
                        : "No linked history"}
                    </button>
                  </td>
                  <td className="amount">{money(product.retail_price)}</td>
                  <td>
                    <span
                      className={`status ${
                        product.is_active && product.status === "ACTIVE"
                          ? "paid"
                          : "pending"
                      }`}
                    >
                      {product.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <EmptyRow
                  cols={7}
                  text={
                    loadError ||
                    (busy
                      ? "Loading products…"
                      : "No products match this search.")
                  }
                />
              )}
            </tbody>
          </table>
        </div>
        <div className="product-table-pagination">
          <span>
            {filtered.length
              ? `Showing ${(currentProductPage - 1) * productPageSize + 1}-${Math.min(
                  currentProductPage * productPageSize,
                  filtered.length
                )} of ${filtered.length}`
              : "0 products"}
          </span>
          <div>
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={currentProductPage <= 1}
            >
              Previous
            </button>
            <span>
              Page {currentProductPage} of {productPageCount}
            </span>
            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(productPageCount, current + 1)
                )
              }
              disabled={currentProductPage >= productPageCount}
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {selectedCostProduct && (
        <div className="panel cost-history-panel">
          <div className="module-toolbar">
            <div>
              <h2>Buying price history · {selectedCostProduct.name}</h2>
              <p>
                Unit buying price is calculated as line total ÷ quantity. Historical data never changes current cost or stock.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setSelectedCostProductId("")}
            >
              Close
            </button>
          </div>
          {historyError && <p className="error-text" role="status">{historyError}</p>}
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>PURCHASE DATE</th>
                  <th>SUPPLIER</th>
                  <th>RECORDED DESCRIPTION</th>
                  <th>QUANTITY</th>
                  <th>LINE TOTAL</th>
                  <th>CALCULATED UNIT COST</th>
                  <th>VERIFICATION</th>
                </tr>
              </thead>
              <tbody>
                {selectedCostHistory.map((item) => (
                  <tr key={item.id}>
                    <td>{item.orderDate || "Date not recorded"}</td>
                    <td>{item.supplierName}</td>
                    <td>{item.description || "Description not recorded"}</td>
                    <td>
                      {item.quantity === null || item.quantity === undefined
                        ? "Not recorded"
                        : `${item.quantity}${item.quantityUnit ? ` ${item.quantityUnit}` : ""}`}
                    </td>
                    <td>
                      {item.lineTotal === null || item.lineTotal === undefined
                        ? "Not recorded"
                        : `${item.currency || "Currency not recorded"} ${Number(item.lineTotal).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </td>
                    <td>
                      {item.unitCost === null
                        ? "Not calculable"
                        : `${item.currency || "Currency not recorded"} ${item.unitCost.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </td>
                    <td>{item.verificationStatus}</td>
                  </tr>
                ))}
                {!selectedCostHistory.length && (
                  <EmptyRow
                    cols={7}
                    text={
                      historyError ||
                      "No historical purchase items are linked to this product."
                    }
                  />
                )}
              </tbody>
            </table>
          </div>
          <p className="muted">
            Cost approval is not performed here. An authorized, transactional cost-approval workflow must be configured before a historical price can change the current product cost.
          </p>
          <h3>Recorded cost changes</h3>
          {priceHistoryError && <p className="error-text" role="status">{priceHistoryError}</p>}
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>RECORDED AT</th>
                  <th>PREVIOUS COST</th>
                  <th>NEW COST</th>
                  <th>REASON</th>
                  <th>SOURCE</th>
                </tr>
              </thead>
              <tbody>
                {selectedCostChanges.map((change) => (
                  <tr key={change.id}>
                    <td>{dateTime(change.created_at)}</td>
                    <td>{change.old_price === null ? "Not recorded" : money(change.old_price)}</td>
                    <td>{money(change.new_price)}</td>
                    <td>{change.reason}</td>
                    <td>{change.source}</td>
                  </tr>
                ))}
                {!selectedCostChanges.length && (
                  <EmptyRow
                    cols={5}
                    text={
                      priceHistoryError ||
                      "No cost changes are recorded for this product."
                    }
                  />
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

function Suppliers({ search, notify }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [canManageSuppliers, setCanManageSuppliers] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    company_name: "",
    contact_name: "",
    phone: "",
    email: "",
    address: "",
    tax_number: "",
    city: "",
    county: "",
    whatsapp: "",
    website: "",
    payment_terms: "",
    notes: "",
  });

  const load = useCallback(async () => {
    try {
      const [canReadSuppliers, canReadProducts, canManage] = await Promise.all([
        hasPermission(supabase, "suppliers.read"),
        hasPermission(supabase, "products.read"),
        hasPermission(supabase, "products.update"),
      ]);
      const allowed = canReadSuppliers || canReadProducts;
      setCanManageSuppliers(allowed && canManage);
      if (!allowed) {
        setRows([]);
        setPermissionDenied(true);
        setLoadError("");
        return;
      }

      const suppliers = await fetchAllRows(() =>
        supabase
          .from("suppliers")
          .select(
            "id,company_name,contact_name,phone,email,city,county,status,profile_completion_status"
          )
          .order("company_name")
      );
      setRows(suppliers);
      setPermissionDenied(false);
      setLoadError("");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not load suppliers.";
      setCanManageSuppliers(false);
      setLoadError(message);
      notify(message);
    } finally {
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const filtered = rows.filter((supplier) =>
    `${supplier.company_name} ${supplier.contact_name || ""} ${
      supplier.phone || ""
    } ${supplier.city || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const selectedSupplier = rows.find(
    (supplier) => supplier.id === selectedSupplierId
  );

  async function save(event) {
    event.preventDefault();
    if (loadError || permissionDenied || !canManageSuppliers || !rows.length) {
      notify(
        loadError ||
          (!canManageSuppliers
            ? "Supplier changes require the existing products.update permission."
            :
          "Supplier creation is paused until this account can read the existing supplier directory."
          )
      );
      return;
    }
    const companyName = form.company_name.trim();
    if (!companyName) {
      notify("Supplier company name is required.");
      return;
    }
    if (
      rows.some(
        (supplier) =>
          supplier.company_name.trim().toLowerCase() ===
          companyName.toLowerCase()
      )
    ) {
      notify("That supplier is already in the visible supplier directory.");
      return;
    }

    const optionalFields = [
      "contact_name",
      "phone",
      "email",
      "address",
      "tax_number",
      "city",
      "county",
      "whatsapp",
      "website",
      "payment_terms",
      "notes",
    ];
    const supplier = { company_name: companyName };
    optionalFields.forEach((field) => {
      supplier[field] = form[field].trim() || null;
    });

    try {
      const { error } = await supabase.from("suppliers").insert(supplier);
      if (error) throw error;
      notify("Supplier profile created. Complete missing information when verified.");
      setShow(false);
      setForm({
        company_name: "",
        contact_name: "",
        phone: "",
        email: "",
        address: "",
        tax_number: "",
        city: "",
        county: "",
        whatsapp: "",
        website: "",
        payment_terms: "",
        notes: "",
      });
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save the supplier.");
    }
  }

  return (
    <>
      <div className="module-toolbar">
        <div>
          <h2>Supplier directory</h2>
          <p>{rows.length} supplier records visible</p>
        </div>
        {!permissionDenied && canManageSuppliers && (
          <button className="primary-button" onClick={() => setShow(!show)}>
            <Plus size={17} /> Add supplier
          </button>
        )}
      </div>
      {permissionDenied && (
        <div className="panel module-note" role="status">
          <h2>Staff access required</h2>
          <p>
            Supabase RLS protects the supplier directory. This account needs suppliers.read or products.read. Ask an administrator to assign an authorized staff role.
          </p>
          <p className="muted">No supplier records have been changed.</p>
        </div>
      )}
      {show && canManageSuppliers && (
        <form className="inline-form multi" onSubmit={save}>
          {(loadError || !rows.length) && (
            <p className="error-text" role="alert">
              {loadError ||
                "Supplier creation is paused because this account cannot see existing supplier rows. Verify supplier RLS access before adding records to avoid duplicates."}
            </p>
          )}
          <input
            required
            placeholder="Company name *"
            value={form.company_name}
            onChange={(event) =>
              setForm({ ...form, company_name: event.target.value })
            }
          />
          <input
            placeholder="Contact person"
            value={form.contact_name}
            onChange={(event) =>
              setForm({ ...form, contact_name: event.target.value })
            }
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <input
            placeholder="Physical / postal address"
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
          />
          <input
            placeholder="KRA PIN / tax number"
            value={form.tax_number}
            onChange={(event) =>
              setForm({ ...form, tax_number: event.target.value })
            }
          />
          <input
            placeholder="City / Town"
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
          />
          <input
            placeholder="County"
            value={form.county}
            onChange={(event) => setForm({ ...form, county: event.target.value })}
          />
          <input
            placeholder="WhatsApp"
            value={form.whatsapp}
            onChange={(event) =>
              setForm({ ...form, whatsapp: event.target.value })
            }
          />
          <input
            placeholder="Website"
            value={form.website}
            onChange={(event) => setForm({ ...form, website: event.target.value })}
          />
          <input
            placeholder="Payment terms"
            value={form.payment_terms}
            onChange={(event) =>
              setForm({ ...form, payment_terms: event.target.value })
            }
          />
          <textarea
            placeholder="Notes / information still required"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
          <button
            className="primary-button"
            disabled={!rows.length || Boolean(loadError)}
          >
            Save supplier
          </button>
        </form>
      )}
      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>SUPPLIER</th>
                <th>CONTACT</th>
                <th>PHONE / EMAIL</th>
                <th>LOCATION</th>
                <th>PROFILE</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((supplier) => (
                <tr key={supplier.id}>
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setSelectedSupplierId(supplier.id)}
                    >
                      {supplier.company_name}
                    </button>
                  </td>
                  <td>{supplier.contact_name || "Information required"}</td>
                  <td>
                    {supplier.phone || "—"}
                    <small className="sub-cell">{supplier.email || "—"}</small>
                  </td>
                  <td>
                    {[supplier.city, supplier.county].filter(Boolean).join(", ") ||
                      "—"}
                  </td>
                  <td>
                    <span className="status pending">
                      {supplier.profile_completion_status || "Not recorded"}
                    </span>
                  </td>
                  <td>{supplier.status || "—"}</td>
                </tr>
              ))}
              {!filtered.length && (
                <EmptyRow
                  cols={6}
                  text={
                    busy
                      ? "Loading suppliers…"
                      : loadError ||
                        (permissionDenied
                          ? "Supplier records are protected by the required staff permission."
                          : "No supplier records match this search.")
                  }
                />
              )}
            </tbody>
          </table>
        </div>
      </div>
      {selectedSupplier && (
        <div className="panel supplier-profile-panel">
          <div className="module-toolbar">
            <div>
              <h2>{selectedSupplier.company_name}</h2>
              <p>Supplier profile · existing database information only</p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setSelectedSupplierId("")}
            >
              Close profile
            </button>
          </div>
          <dl className="supplier-profile-grid">
            <div><dt>Contact</dt><dd>{selectedSupplier.contact_name || "Information required"}</dd></div>
            <div><dt>Phone</dt><dd>{selectedSupplier.phone || "Information required"}</dd></div>
            <div><dt>Email</dt><dd>{selectedSupplier.email || "Information required"}</dd></div>
            <div><dt>Location</dt><dd>{[selectedSupplier.city, selectedSupplier.county].filter(Boolean).join(", ") || "Information required"}</dd></div>
            <div><dt>Profile status</dt><dd>{selectedSupplier.profile_completion_status || "Not recorded"}</dd></div>
            <div><dt>Supplier status</dt><dd>{selectedSupplier.status || "Not recorded"}</dd></div>
          </dl>
          <SupplierPurchaseHistory search={search} supplierId={selectedSupplier.id} compact />
        </div>
      )}
    </>
  );
}

function Customers({ search, notify }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    customer_type: "RETAIL",
    tax_number: "",
    credit_limit: "0",
  });

  const load = useCallback(async () => {
    try {
      const customers = await fetchAllRows(() =>
        supabase
          .from("customers")
          .select("id,name,phone,email,customer_type,status,credit_limit")
          .order("name")
      );
      setRows(customers);
      setLoadError("");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not load customers.";
      setLoadError(message);
      notify(message);
    } finally {
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const filtered = rows.filter((customer) =>
    `${customer.name} ${customer.phone || ""} ${customer.email || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  async function save(event) {
    event.preventDefault();
    const name = form.name.trim();
    const creditLimit = Number(form.credit_limit);
    if (!name || !Number.isFinite(creditLimit) || creditLimit < 0) {
      notify("Enter a customer name and a valid non-negative credit limit.");
      return;
    }

    try {
      const { error } = await supabase.from("customers").insert({
        name,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        customer_type: form.customer_type,
        tax_number: form.tax_number.trim() || null,
        credit_limit: creditLimit,
      });
      if (error) throw error;
      notify("Customer created.");
      setShow(false);
      setForm({
        name: "",
        phone: "",
        email: "",
        customer_type: "RETAIL",
        tax_number: "",
        credit_limit: "0",
      });
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save customer.");
    }
  }

  return (
    <>
      <div className="module-toolbar">
        <div>
          <h2>Customer directory</h2>
          <p>Existing customer accounts and credit limits.</p>
        </div>
        <button className="primary-button" onClick={() => setShow(!show)}>
          <Plus size={17} /> Add customer
        </button>
      </div>
      {show && (
        <form className="inline-form" onSubmit={save}>
          <input
            required
            placeholder="Customer name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <select
            value={form.customer_type}
            onChange={(event) =>
              setForm({ ...form, customer_type: event.target.value })
            }
          >
            <option>RETAIL</option>
            <option>WHOLESALE</option>
            <option>CONTRACTOR</option>
            <option>DEALER</option>
          </select>
          <input
            placeholder="KRA PIN"
            value={form.tax_number}
            onChange={(event) =>
              setForm({ ...form, tax_number: event.target.value })
            }
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            placeholder="Credit limit"
            value={form.credit_limit}
            onChange={(event) =>
              setForm({ ...form, credit_limit: event.target.value })
            }
          />
          <button className="primary-button">Save customer</button>
        </form>
      )}
      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>TYPE</th>
                <th>CREDIT LIMIT</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <strong>{customer.name}</strong>
                  </td>
                  <td>{customer.phone || "—"}</td>
                  <td>{customer.email || "—"}</td>
                  <td>{customer.customer_type}</td>
                  <td>{money(customer.credit_limit)}</td>
                  <td>{customer.status || "—"}</td>
                </tr>
              ))}
              {!filtered.length && (
                <EmptyRow
                  cols={6}
                  text={
                    loadError ||
                    (busy
                      ? "Loading customers…"
                      : "No customer records are visible to this account.")
                  }
                />
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Sales({ search, heading = "POS sales ledger", salesChannel = "POS", statusFilter = "" }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      setBusy(true);
      setLoadError("");
      try {
        const sales = await fetchAllRows(() =>
          {
            let query = supabase
              .from("orders")
              .select(
                "id,order_number,total,payment_status,order_status,created_at,processed_by_staff_name,customers(name),sales_channel"
              );
            if (salesChannel) query = query.eq("sales_channel", salesChannel);
            return query.order("created_at", { ascending: false });
          }
        );
        if (active) setRows(sales);
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load sales."
          );
        }
      } finally {
        if (active) setBusy(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [salesChannel]);

  const normalizedStatus = statusFilter.toUpperCase();
  const filtered = rows.filter((sale) => {
    const currentStatus = String(sale.order_status || "").toUpperCase();
    const statusMatches = !normalizedStatus
      || currentStatus === normalizedStatus
      || (normalizedStatus === "CANCELLED" && currentStatus === "CANCELED");
    const searchMatches = `${sale.order_number} ${sale.customers?.name || ""} ${
      sale.processed_by_staff_name || ""
    }`.toLowerCase().includes(search.toLowerCase());
    return statusMatches && searchMatches;
  });

  return (
    <>
      <div className="module-toolbar">
        <div>
          <h2>{heading}</h2>
          <p>Live orders visible to your signed-in account.</p>
        </div>
        <span className="live-chip">
          <i /> VISIBLE RECORDS
        </span>
      </div>
      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ORDER NUMBER</th>
                <th>CUSTOMER</th>
                <th>PROCESSED BY</th>
                <th>DATE</th>
                <th>TOTAL</th>
                <th>PAYMENT</th>
                <th>ORDER</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sale) => (
                <tr key={sale.id}>
                  <td className="order-id">{sale.order_number}</td>
                  <td>{sale.customers?.name || "Walk-in"}</td>
                  <td>{sale.processed_by_staff_name || "—"}</td>
                  <td>{dateTime(sale.created_at)}</td>
                  <td className="amount">{money(sale.total)}</td>
                  <td>{sale.payment_status}</td>
                  <td>{sale.order_status}</td>
                </tr>
              ))}
              {!filtered.length && (
                <EmptyRow
                  cols={7}
                  text={
                    loadError ||
                    (busy
                      ? "Loading sales…"
                      : "No POS transactions are visible to this account.")
                  }
                />
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Purchases({ search }) {
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [orderAccessDenied, setOrderAccessDenied] = useState(false);
  const [supplierAccessDenied, setSupplierAccessDenied] = useState(false);
  const [supplierFilter, setSupplierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const canReadOrders = await hasPermission(supabase, "inventory.adjust");
        const orders = canReadOrders
          ? await fetchAllRows(() =>
              supabase
                .from("purchase_orders")
                .select(
                  "id,order_number,supplier_id,status,subtotal,tax,total,expected_at,created_at,suppliers(company_name)"
                )
                .order("created_at", { ascending: false })
            )
          : [];
        const canReadSuppliers = await hasPermission(supabase, "products.read");
        const supplierRows = canReadSuppliers
          ? await fetchAllRows(() =>
              supabase.from("suppliers").select("id,company_name").order("company_name")
            )
          : [];
        if (active) {
          setRows(orders);
          setSuppliers(supplierRows);
          setOrderAccessDenied(!canReadOrders);
          setSupplierAccessDenied(!canReadSuppliers);
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load purchases."
          );
        }
      } finally {
        if (active) setBusy(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = rows.filter((order) =>
    `${order.order_number} ${order.suppliers?.company_name || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()) &&
    (!supplierFilter || order.supplier_id === supplierFilter) &&
    (!statusFilter || order.status === statusFilter) &&
    (!fromDate || order.created_at?.slice(0, 10) >= fromDate) &&
    (!toDate || order.created_at?.slice(0, 10) <= toDate)
  );
  const statuses = [...new Set(rows.map((order) => order.status).filter(Boolean))].sort();

  return (
    <>
      <div className="module-toolbar">
        <div>
          <h2>Procurement &amp; purchase orders</h2>
          <p>Existing purchase orders are read from Supabase and remain separate from historical notebook entries.</p>
        </div>
        <span className="live-chip">{suppliers.length} VISIBLE SUPPLIERS</span>
      </div>
      {orderAccessDenied && (
        <div className="panel module-note" role="status">
          <h2>Purchase order access required</h2>
          <p>
            Current Supabase RLS requires inventory.adjust to read purchase orders. Ask an administrator to assign an authorized staff role.
          </p>
        </div>
      )}
      <div className="inline-form history-filters" aria-label="Purchase order filters">
        <label>
          Supplier
          <select
            value={supplierFilter}
            disabled={supplierAccessDenied}
            onChange={(event) => setSupplierFilter(event.target.value)}
          >
            <option value="">All suppliers</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>{supplier.company_name}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label>
          Created from
          <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label>
          Created to
          <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </label>
      </div>
      <div className="panel">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PO NUMBER</th>
                <th>SUPPLIER</th>
                <th>CREATED</th>
                <th>EXPECTED</th>
                <th>TOTAL</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id}>
                  <td className="order-id">{order.order_number}</td>
                  <td>{order.suppliers?.company_name || "—"}</td>
                  <td>{dateTime(order.created_at)}</td>
                  <td>{order.expected_at || "—"}</td>
                  <td className="amount">{money(order.total)}</td>
                  <td>{order.status}</td>
                </tr>
              ))}
              {!filtered.length && (
                <EmptyRow
                  cols={6}
                  text={
                    loadError ||
                    (busy
                      ? "Loading purchase orders…"
                      : orderAccessDenied
                        ? "Purchase orders are protected by the required staff permission."
                        : "No purchase orders match these filters.")
                  }
                />
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel procurement-note">
        <h2>Historical price comparison</h2>
        <p>
          Choose a supplier above to review its notebook purchases while comparing buying prices. Historical rows never increase stock or create payments.
        </p>
        {supplierAccessDenied && (
          <p className="error-text" role="status">
            Supplier selection requires products.read under the current RLS policy.
          </p>
        )}
        {supplierFilter && !supplierAccessDenied && (
          <SupplierPurchaseHistory search="" supplierId={supplierFilter} compact />
        )}
        <p className="muted">
          Draft purchase-order entry is not enabled: the current database schema has no fields for purchase date, discount, supplier reference, or notes. No unsupported values are silently dropped.
        </p>
      </div>
    </>
  );
}
function ModuleInfo({ name }) {
  return (
    <div className="panel module-note">
      <div className="placeholder-icon"><Boxes size={30} /></div>
      <h2>{name}</h2>
      <p>
        This section is listed for navigation, but its live workflow has not yet been
        connected to verified database fields, permissions, and transaction boundaries.
      </p>
      <p className="muted">
        No transaction is created here. The existing connected modules remain available
        from the sidebar while this workflow is completed and tested.
      </p>
    </div>
  );
}
export default App;
