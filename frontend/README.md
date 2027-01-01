# DANTOWN SMART POS frontend

## Run locally

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server is normally available at `http://localhost:5173/`.

## Supabase configuration

Copy `.env.example` to `.env` when deploying to a different Supabase project, then set:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The existing project URL and publishable key are fallback values in
`src/lib/supabaseConfig.js`. A publishable/anon key is intended for browser
clients; **never put a Supabase service-role or secret key in frontend code**.
Database authorization must be enforced by Supabase Auth and RLS.

## Integrated functionality

- Supabase email/password authentication with persisted sessions.
- Searchable, expandable business sidebar with dashboard, sales, CRM, finance,
  inventory, procurement, returns, documents, reporting, staff, notifications,
  and settings groups. The POS/Till remains a separate quick-sales entry.
- Management dashboard reads visible orders, customers, products, inventory,
  payments, and credit approvals. It shows daily/monthly recorded order totals,
  seven-day sales trend, recent-order product counts, low-stock lines, customer
  credit balances, and pending credit approvals. Profit, expense, supplier
  payable, refund, and stock-valuation figures are explicitly marked unavailable
  until their source data and permissions are verified.
- Product catalogue and draft product entry.
- Supplier and customer directories. Supplier reads require `suppliers.read`
  or the existing `products.read` permission; creating suppliers still requires
  `products.update` and a visible directory to avoid hidden-record duplicates.
- Supplier purchase history with supplier/date/amount/verification filters,
  notebook source references, item quantities, and unit-cost calculation from
  recorded line total divided by quantity. Historical rows are read-only and do
  not affect stock, payments, or current product costs.
- Supplier profiles show their linked historical purchase records. Product
  rows expose matched historical buying prices without overwriting current cost.
- POS cart and checkout through `complete_pos_sale_authorized`.
- POS sales history and a filtered, read-only purchase-order listing with
  supplier history comparison.
- Credit Customers directory and ledger, with customer registration,
  credit-limit requests, manager review through the existing
  `review_customer_credit_request` RPC, and read-only order/payment details.
- Existing themes and installable PWA configuration.

Navigation links open the connected page where an existing workflow is
available; other sections explain that their live workflow is not yet connected
instead of presenting fabricated records. Credit payment posting, statements,
returns, loyalty, communication delivery, and document conversion are not
implemented by the credit page. Payment method totals on the dashboard reflect
stored payment rows across statuses and are not confirmation of settlement.
Supplier banking data is not collected or displayed in this frontend, and
authenticated browser access to banking columns is restricted by the
supplier-history migration.

## Supplier data access and import boundary

The linked Supabase database has `supplier_purchase_history` and
`supplier_purchase_history_items` tables. The migration at
`supabase/migrations/20270101115701_supplier_history_read_access.sql` adds
`suppliers.read` to all non-Customer staff roles and the related RLS policies.
It also limits authenticated supplier-table reads and writes to non-bank
columns; supplier banking columns are not available through direct browser
queries. Historical product labels are returned by a permission-checked RPC
that exposes only product name and SKU. Existing role checks remain in place,
and the UI does not bypass RLS. Password behavior was not changed.

The live role map currently has no assigned staff accounts; the existing
authenticated Customer account therefore remains unable to see staff-only
supplier/history rows until it is assigned an authorized staff role. The
current purchase-order SELECT policy still requires `inventory.adjust`.

The supplied register workbook and compiled scans were reconciled against the
existing source keys: all 395 source batches (117 from Scan 1, 123 from Scan 2,
and 155 from Scan 3) are already present, so no duplicate purchase-history
rows were inserted. The master catalogue contains 145 source rows; all are
stored in `dantown_import_review` for review. The exact, case-sensitive check
found no product-name matches in the live 2,654-row catalogue. No active
products, prices, stock, payments, or supplier records were changed by this
staging import. The workbook explicitly marks unit costs, selling prices, and
quantities as unavailable or unclear, so these values must be reviewed rather
than inferred.

The current database schema also lacks purchase-order fields for purchase
date, discount, supplier reference, and notes, so draft-order writes are
intentionally not exposed until a safe migration and transaction flow are
approved.

The authenticated browser client only sees rows allowed by RLS. An empty result
does not prove a table is empty. Verify that the signed-in account has an
authorized staff role before testing directory/history content. Do not test
checkout with a real sale until its RPC, RLS policies, payment flow, and stock
effects have been verified.

## Checks and deployment

Run `npm run lint` and `npm run build` from this directory. The build generates
the PWA service worker and manifest under `dist/`. Deploy the built `dist/`
directory over HTTPS with SPA fallback routing enabled, and configure the
publishable Supabase URL/key for the target environment.
