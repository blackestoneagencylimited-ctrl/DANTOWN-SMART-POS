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
  ScanBarcode,
  Eye
} from "lucide-react";

import { themes } from "./themes/themes";
import { applyTheme, loadSavedTheme } from "./themes/applyThemes";
import Dashboard from "./components/Dashboard";
import ProductWorkspace from "./components/ProductWorkspace";
import "./App.css";
import OpeningScreen from "./components/opening.Screen";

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

function Workspace() {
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
            <span>ELECTRICAL KITALE</span>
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

          <div className="public-readonly-status">
            <Eye size={16} />
            <span>Public read-only mode</span>
          </div>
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
              <div className="avatar"><Eye size={16} /></div>
              <div className="user-info">
                <strong>Public access</strong>
                <span>Read-only mode</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="welcome-section">
            <div>
              <p className="welcome-date">BUSINESS OVERVIEW</p>
              <h1>{activePage === "Dashboard"
                ? "DANTOWN ELECTRICAL KITALE"
                : activePage}
              </h1>
              <p className="welcome-subtitle">
                {activePage === "Dashboard"
                  ? "BRINGING YOUR WORLD TO LIFE"
                  : "DANTOWN ELECTRICAL KITALE · BRINGING YOUR WORLD TO LIFE"}
              </p>
            </div>

            <button className="primary-button" onClick={() => setActivePage("Point of Sale")}>
              <Plus size={18} />
              New Sale
            </button>
          </div>

          {activePage === "Dashboard" ? (
            <>
              <Dashboard onNavigate={setActivePage} />

              <footer className="dashboard-footer">
                <span>© {new Date().getFullYear()} Dantown Electrical Kitale. All rights reserved.</span>
                <span>Business Management System</span>
              </footer>
            </>
          ) : activePage === "Point of Sale" || activePage === "Products & Inventory" ? (
            <ProductWorkspace
              mode={activePage === "Point of Sale" ? "pos" : "catalogue"}
            />
          ) : (
            <section className="module-placeholder">
              <div className="placeholder-icon">
                <ScanBarcode size={35} />
              </div>
              <h2>{activePage}</h2>
              <p>
                This module is not connected to verified business data yet.
                It will be enabled after its database schema and access permissions are reviewed.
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


function App() {
  return (
    <>
      <Workspace />
      <OpeningScreen />
    </>
  );
}

export default App;