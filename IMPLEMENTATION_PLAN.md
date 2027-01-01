# DANTOWN ELECTRICAL KITALE — Implementation Plan

## Objective

Upgrade the existing React/Vite application in place, preserving its current catalogue, POS cart, theme engine, PWA configuration, and Supabase project. Use JavaScript/JSX, Lucide React, the existing CSS approach, KES, and the existing PostgreSQL database.

## Verified baseline

- `frontend/src/App.jsx` now mounts the supplied authenticated integration shell. Dashboard, products, customers, suppliers, POS, sales history, and purchase-order read views are connected to Supabase; remaining navigation entries are informational, not completed workflows.
- The POS checkout calls `complete_pos_sale_authorized`; no live sale or other data-writing workflow was tested in this task.
- Supabase Auth uses persisted sessions and the existing publishable-key client. The browser session could read 2,653 active products and one customer, but no supplier rows were visible to that account. RLS may filter results, so empty lists do not prove the underlying tables are empty.
- The root FastAPI service only exposes `/` and `/api/health`; its database/model/schema files are empty.
- No SQL migration or schema export is present in the repository or supplied ZIP. The ZIP documentation claims that a customer INSERT policy and POS RPC were applied, but their definitions and grants were not available for independent verification.
- The theme picker, DANTOWN brand palette, dark theme, and PWA configuration are retained.
- The management shell now has 12 searchable, expandable business groups while
  keeping the POS/Till as a separate shortcut. The dashboard reads verified
  order, payment, inventory, customer, product, and credit-approval records;
  profit, expenses, supplier payables, refunds, and stock valuation remain
  unavailable until their source relations and access rules are verified.

## Implementation phases

### Phase 0 — Database and security discovery

1. Obtain a schema-only export for `suppliers`, `supplier_products`, `supplier_product_catalogue`, `products`, `brands`, and `purchase_orders`.
2. Review column types, constraints, foreign keys, indexes, triggers, existing migrations, RLS policies, Storage policies, and Auth role claims.
3. Confirm how existing supplier/catalogue tables overlap before writing a migration; preserve records and never auto-merge duplicates.
4. Agree on role-to-permission mapping and authorized visibility of supplier banking and customer data.

**Gate:** do not apply database migrations or test real write transactions until the existing schema, policies, and function definitions are reviewed. Frontend write controls in the supplied integration are not production-verified.

### Phase 1 — Brand, application shell, authentication, and permissions

1. Apply DANTOWN ELECTRICAL KITALE identity and “BRINGING YOUR WORLD TO LIFE”.
2. Update the existing theme engine with the navy/blue/orange brand palette and a usable dark theme.
3. Enable Supabase Auth only with a verified staff login flow; load permissions from trusted server-side claims or an approved RLS-protected role source.
4. Replace public-data indicators with authenticated identity and enforce navigation/action permissions.

### Phase 2 — Supplier management

1. Add a supplier service using only verified existing columns and the authenticated Supabase client.
2. Build supplier metrics, searchable/filterable directory, add/edit/deactivate flows, and profile completion tracking.
3. Build supplier profiles with overview, contacts, linked products/brands, orders/history, payments, documents, notes, and activities.
4. Mask banking data and restrict it to authorized roles; log sensitive changes.

### Phase 3 — Supplier product catalogue

1. Reuse verified relationship tables and add a migration only if a relationship or required field is genuinely missing.
2. Prevent duplicate supplier/product links with a database uniqueness constraint where safe.
3. Support supplier SKU/specifications, brand, quoted cost, currency, and lead time without changing POS selling prices.
4. Track supplier price changes as history; do not invent quoted values.

### Phase 4 — Purchasing and inventory receiving

1. Build draft/approval/sent purchase-order workflows with unique numbering and validated totals.
2. Record partial receipts and supplier invoices/payments against verified relationships.
3. Implement receiving and stock updates as an atomic, idempotent database transaction; do not change inventory before goods are confirmed.
4. Derive paid status from recorded payments; never mark an unpaid invoice as paid.
5. Add printable/downloadable purchase orders and outstanding-order/payment alerts.

### Phase 5 — Supplier documents

1. Review existing Storage buckets and policies.
2. Add only required private buckets/policies; authorize uploads and downloads by role and supplier relationship.
3. Support upload, preview, download, and audit metadata without public links to sensitive documents.

### Phase 6 — Remaining business modules

Implement and connect sales history, products/inventory, categories, brands, customers, purchases, quotations, invoices, delivery notes, reports, cash management, staff/security, and settings one page at a time using the actual schema and transaction boundaries. Do not display fabricated financial or stock figures.

### Phase 7 — Verification and rollout

For each module, test loading/error/empty/success states, input validation, permissions, mobile layout, and database workflows. Add focused tests for duplicate prevention, transactional receiving, totals, and access controls. Run lint, build, and available automated tests; review RLS and Storage policies before deployment.

## Current execution scope

The supplied integration ZIP has been merged into the frontend while retaining the existing PWA and theme work. The searchable grouped sidebar and management dashboard are connected to the verified read sources listed above. Lint/build and authenticated read-only browser navigation were verified. No database migration was applied and no business records were written. Do not claim the remaining document, accounting, procurement, reporting, returns/refunds, or security workflows are complete.

## Current blockers

- The documented Supabase migrations are absent from the ZIP; provide the SQL and verify the live function/policy definitions before reapplying or relying on them.
- Schema-only DDL, RLS/Storage policy definitions, and a trusted permission source are required before enabling supplier writes, banking data, purchase receiving, payments, documents, or role administration.
- A safe authenticated staging account and explicit payment test data are required before end-to-end POS checkout testing.
