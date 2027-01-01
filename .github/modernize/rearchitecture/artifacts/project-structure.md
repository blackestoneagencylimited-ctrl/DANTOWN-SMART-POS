# Project Structure

## Classification

Full-stack repository with a React/Vite browser application and a small FastAPI service. The tracked source inventory contains 59 files: 47 frontend files, 8 backend files (including two tracked Python bytecode files), three root files, and one Supabase migration. Of the frontend files, 35 are under `frontend/src/` and five are public PWA assets.

## Modules and layers

- `frontend/` — deployable SPA/PWA; npm manifest and Vite configuration live here.
  - `src/main.jsx` — React DOM bootstrap.
  - `src/App.jsx` — active authentication, shell, state-based navigation, and inline POS/catalogue/supplier/customer/sales/purchase views.
  - `src/businessNavigation.js` — 12 expandable navigation groups and 114 submenu entries.
  - `src/components/` — standalone Dashboard, Credit Customers, and Supplier Purchase History components, plus legacy/unmounted AuthGate, ProductWorkspace, and OpeningScreen components.
  - `src/lib/` — Supabase client/config, row pagination, permission helpers, and pure dashboard/credit/supplier-history calculations.
  - `src/context/` — AuthContext used by the unmounted AuthGate, not by the active App shell.
  - `src/themes/` — theme definitions and CSS variable application.
  - `public/` — installable PWA icons and static assets.
- `backend/app/` — FastAPI app and empty config/database/model/schema modules. `main.py` defines only `GET /` and `GET /api/health`.
- `supabase/migrations/` — one supplier-history read-access migration; no schema snapshot or migrations defining the referenced business tables/functions are checked in.
- `schema.sql` — empty file.
- `IMPLEMENTATION_PLAN.md` and `frontend/README.md` — scope, safety boundaries, and documented implementation status.
- `.github/modernize/.runtime/agent-hooks/` — local modernization tooling; no application CI workflow is present in the tracked repository.
- `backups/` and `offline/` — directories present in the workspace, with no tracked application source files discovered.

## Layer and entry-point architecture

The frontend has no URL router. `App.jsx` stores the selected navigation item in React state and conditionally renders a page. Twenty-one menu entries resolve to connected components/views; the remaining 93 display `ModuleInfo`, which explicitly states that the workflow is not connected.

The browser data layer uses the Supabase JavaScript client directly. There is no frontend call to the FastAPI service. A second `ProductWorkspace` component performs unauthenticated REST reads and has a non-persistent checkout button, but it is not imported into the active application.

The FastAPI layer has no service, repository, ORM, or application database implementation. `backend/app/config.py`, `database.py`, `models.py`, and `schemas.py` are zero bytes. No backend dependency manifest is tracked.

The only checked-in database migration grants permission-controlled supplier/history reads and defines the product-label RPC. The broader live schema is not represented in this repository.

## Runtime and deployment entry points

- Frontend: `frontend/index.html` → `frontend/src/main.jsx` → `frontend/src/App.jsx`.
- PWA: `frontend/vite.config.js` configures the installable manifest, auto-updating service worker, precache patterns, and network-only Supabase requests.
- Backend: `backend/app/main.py` creates the FastAPI app; CORS allows only `localhost:5173` and `127.0.0.1:5173`.
- Deployment: frontend `build` emits `frontend/dist`; no checked-in `vercel.json`, backend deployment configuration, or GitHub Actions workflow was found.

## Source-derived active domains

Authentication/session, business navigation, dashboard reporting, POS checkout, product catalogue, suppliers and supplier history, customers and credit approvals, sales ledger, and read-only purchase orders. Finance, returns/refunds, documents, reports beyond dashboard, HR, and most notification/settings destinations are navigation-only.
