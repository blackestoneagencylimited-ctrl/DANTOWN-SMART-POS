import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  FileText,
  Truck,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  ChevronDown,
  Menu,
  Palette,
  Wallet,
  ClipboardList,
  ArrowUpRight,
  Clock3,
  AlertTriangle,
  ScanBarcode,
  LogOut
} from "lucide-react";

import { themes } from "./themes/themes";
import { applyTheme, loadSavedTheme } from "./themes/applyThemes";
import "./App.css";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
      { name: "Point of Sale", icon: ShoppingCart },
      { name: "Sales History", icon: ClipboardList }
    ]
  },
  {
    title: "BUSINESS MANAGEMENT",
    items: [
      { name: "Products & Inventory", icon: Package },
      { name: "Customers", icon: Users },
      { name: "Suppliers", icon: Truck },
      { name: "Purchases", icon: Wallet }
    ]
  },
  {
    title: "DOCUMENT CENTRE",
    items: [
      { name: "Quotations", icon: FileText },
      { name: "Invoices", icon: FileText },
      { name: "Delivery Notes", icon: Truck },
      { name: "Purchase Orders", icon: ClipboardList }
    ]
  },
  {
    title: "MANAGEMENT",
    items: [
      { name: "Reports & Analytics", icon: BarChart3 },
      { name: "Cash Management", icon: Wallet },
      { name: "Settings", icon: Settings }
    ]
  }
];

const stats = [
  {
    label: "Today's Sales",
    value: "KES 248,500",
    change: "+12.8%",
    icon: ShoppingCart,
    color: "blue"
  },
  {
    label: "Total Orders",
    value: "186",
    change: "+8.2%",
    icon: ClipboardList,
    color: "orange"
  },
  {
    label: "Total Customers",
    value: "1,284",
    change: "+5.4%",
    icon: Users,
    color: "green"
  },
  {
    label: "Low Stock Items",
    value: "12",
    change: "Needs attention",
    icon: AlertTriangle,
    color: "red"
  }
];

const recentSales = [
  {
    id: "DT-2026-001",
    customer: "James Mwangi",
    date: "Today, 10:42 AM",
    amount: "KES 24,500",
    status: "Paid"
  },
  {
    id: "DT-2026-002",
    customer: "Grace Wanjiku",
    date: "Today, 10:18 AM",
    amount: "KES 18,200",
    status: "Paid"
  },
  {
    id: "DT-2026-003",
    customer: "Peter Kamau",
    date: "Today, 09:56 AM",
    amount: "KES 42,000",
    status: "Pending"
  },
  {
    id: "DT-2026-004",
    customer: "Mary Njeri",
    date: "Today, 09:30 AM",
    amount: "KES 12,800",
    status: "Paid"
  }
];

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [selectedTheme, setSelectedTheme] = useState(
    localStorage.getItem("dantown-theme") || "blueSpirit"
  );
  const [themeOpen, setThemeOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadSavedTheme();
  }, []);

  const changeTheme = (themeId) => {
    applyTheme(themeId);
    setSelectedTheme(themeId);
    setThemeOpen(false);
  };

  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? "" : "sidebar-closed"}`}>
        <div className="brand">
          <div className="brand-icon">D</div>
          <div className="brand-text">
            <h2>DANTOWN</h2>
            <span>SMART BUSINESS</span>
          </div>
        </div>

        <div className="store-label">
          <span className="online-dot"></span>
          MAIN BRANCH
          <ChevronDown size={15} />
        </div>

        <div className="navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <p className="nav-heading">{group.title}</p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    className={`nav-item ${
                      activePage === item.name ? "active" : ""
                    }`}
                    onClick={() => {
                      setActivePage(item.name);
                      setSidebarOpen(false);
                    }}
                  >
                    <Icon size={19} strokeWidth={1.8} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon">?</div>
            <div>
              <strong>Need assistance?</strong>
              <span>Dantown Support Centre</span>
            </div>
          </div>

          <button className="logout-button">
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="main-area">

        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span>/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">

            <div className="search-box">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search anything..."
              />
              <kbd>⌘ K</kbd>
            </div>

            <div className="theme-wrapper">
              <button
                className="icon-button"
                onClick={() => setThemeOpen(!themeOpen)}
                title="Change appearance"
              >
                <Palette size={19} />
              </button>

              {themeOpen && (
                <div className="theme-dropdown">
                  <h3>Appearance</h3>
                  <p>Choose your Dantown theme</p>

                  {Object.entries(themes).map(([id, theme]) => (
                    <button
                      key={id}
                      className={`theme-option ${
                        selectedTheme === id ? "theme-selected" : ""
                      }`}
                      onClick={() => changeTheme(id)}
                    >
                      <span className="theme-swatches">
                        {Object.values(theme.colors)
                          .slice(0, 4)
                          .map((color, index) => (
                            <i
                              key={index}
                              style={{ background: color }}
                            />
                          ))}
                      </span>
                      {theme.name}
                      {selectedTheme === id && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button className="icon-button notification-button">
              <Bell size={19} />
              <span></span>
            </button>

            <div className="user-profile">
              <div className="avatar">AD</div>
              <div className="user-info">
                <strong>Administrator</strong>
                <span>System Admin</span>
              </div>
              <ChevronDown size={16} />
            </div>
          </div>
        </header>

        <div className="page-content">

          <div className="welcome-section">
            <div>
              <p className="welcome-date">BUSINESS OVERVIEW</p>
              <h1>{activePage === "Dashboard"
                ? "Welcome to Dantown Centre"
                : activePage}
              </h1>
              <p className="welcome-subtitle">
                Manage your business operations from one intelligent workspace.
              </p>
            </div>

            <button className="primary-button">
              <Plus size={18} />
              Create New
            </button>
          </div>

          {activePage === "Dashboard" ? (
            <>
              {/* STATISTICS */}
              <section className="stats-grid">
                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div className="stat-card" key={stat.label}>
                      <div className="stat-top">
                        <span>{stat.label}</span>
                        <div className={`stat-icon ${stat.color}`}>
                          <Icon size={20} />
                        </div>
                      </div>

                      <h2>{stat.value}</h2>

                      <div className="stat-bottom">
                        <span className={stat.color === "red" ? "warning-text" : "positive-text"}>
                          {stat.change}
                        </span>
                        <span>vs previous period</span>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* QUICK ACTIONS */}
              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <h2>Quick Actions</h2>
                    <p>Access your most important business activities.</p>
                  </div>
                </div>

                <div className="quick-actions">
                  <button onClick={() => setActivePage("Point of Sale")}>
                    <div className="action-icon blue">
                      <ShoppingCart size={22} />
                    </div>
                    <strong>New Sale</strong>
                    <span>Open POS register</span>
                    <ArrowUpRight size={17} className="action-arrow" />
                  </button>

                  <button onClick={() => setActivePage("Quotations")}>
                    <div className="action-icon orange">
                      <FileText size={22} />
                    </div>
                    <strong>New Quotation</strong>
                    <span>Create customer quote</span>
                    <ArrowUpRight size={17} className="action-arrow" />
                  </button>

                  <button onClick={() => setActivePage("Products & Inventory")}>
                    <div className="action-icon green">
                      <Package size={22} />
                    </div>
                    <strong>Add Product</strong>
                    <span>Manage catalogue</span>
                    <ArrowUpRight size={17} className="action-arrow" />
                  </button>

                  <button onClick={() => setActivePage("Customers")}>
                    <div className="action-icon purple">
                      <Users size={22} />
                    </div>
                    <strong>Add Customer</strong>
                    <span>Customer directory</span>
                    <ArrowUpRight size={17} className="action-arrow" />
                  </button>
                </div>
              </section>

              {/* LOWER DASHBOARD */}
              <section className="dashboard-bottom">

                <div className="panel sales-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent Sales</h2>
                      <p>Your latest sales transactions.</p>
                    </div>
                    <button className="text-button"
                      onClick={() => setActivePage("Sales History")}>
                      View all
                    </button>
                  </div>

                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>ORDER ID</th>
                          <th>CUSTOMER</th>
                          <th>DATE</th>
                          <th>AMOUNT</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>

                      <tbody>
                        {recentSales.map((sale) => (
                          <tr key={sale.id}>
                            <td className="order-id">{sale.id}</td>
                            <td>{sale.customer}</td>
                            <td>{sale.date}</td>
                            <td className="amount">{sale.amount}</td>
                            <td>
                              <span className={`status ${sale.status.toLowerCase()}`}>
                                {sale.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="panel attention-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Attention Required</h2>
                      <p>Items that need your attention.</p>
                    </div>
                    <AlertTriangle size={19} />
                  </div>

                  <div className="attention-item">
                    <div className="attention-symbol red">
                      <Package size={19} />
                    </div>
                    <div>
                      <strong>Low stock products</strong>
                      <span>12 products need restocking</span>
                    </div>
                    <ArrowUpRight size={17} />
                  </div>

                  <div className="attention-item">
                    <div className="attention-symbol orange">
                      <Clock3 size={19} />
                    </div>
                    <div>
                      <strong>Pending quotations</strong>
                      <span>Review outstanding quotations</span>
                    </div>
                    <ArrowUpRight size={17} />
                  </div>

                  <div className="attention-item">
                    <div className="attention-symbol blue">
                      <Wallet size={19} />
                    </div>
                    <div>
                      <strong>Pending payments</strong>
                      <span>Review payment records</span>
                    </div>
                    <ArrowUpRight size={17} />
                  </div>
                </div>
              </section>

              <footer className="dashboard-footer">
                <span>© 2026 Dantown Smart POS. All rights reserved.</span>
                <span>Business Management System</span>
              </footer>
            </>
          ) : (
            <section className="module-placeholder">
              <div className="placeholder-icon">
                <ScanBarcode size={35} />
              </div>
              <h2>{activePage}</h2>
              <p>
                This module is part of the Dantown development plan.
                Its working features will be built and connected in upcoming stages.
              </p>
              <button className="primary-button"
                onClick={() => setActivePage("Dashboard")}>
                Return to Dashboard
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;