# Existing Data Model Evidence

## Evidence boundary

This inventory is derived from Supabase queries, RPC calls, and the one checked-in migration. `schema.sql` is empty, and table/function DDL, constraints, indexes, triggers, transaction definitions, and the full RLS policy set are not available here. Field lists below are only fields selected, inserted, or otherwise referenced in source; they are not complete table definitions.

## Referenced entities and relationships

- `profiles`: `id`, `full_name`, `phone`, `status`; loaded for the signed-in user.
- `products`: `id`, `name`, `sku`, `barcode`, `retail_price`, `promotional_price`, `cost_price`, `vat_rate`, `minimum_selling_price`, `unit_of_measure`, `status`, `is_active`, `category_id`; linked to `categories`, inventory, order lines, supplier-history items, and price history by source usage.
- `categories`: `id`, `name`, `is_active`, `sort_order`; product catalogue uses `products.category_id`.
- `inventory`: `product_id`, `warehouse_id`, `quantity`, `reserved_quantity`, `reorder_level`; product stock is read by the POS/dashboard.
- `customers`: `id`, `name`, `phone`, `email`, `customer_type`, `status`, `credit_limit`, `credit_enabled`, `credit_terms_days`, `credit_approved_at`; orders reference `customer_id`.
- `orders`: `id`, `order_number`, `customer_id`, `total`, `balance_amount`, `sale_mode`, `due_date`, `payment_status`, `order_status`, `sales_channel`, `created_at`, `processed_by_staff_name`; read by dashboard, sales ledger, and credit page.
- `order_items`: `order_id`, `product_name_snapshot`, `sku_snapshot`, `quantity`, `unit_price`, `line_total`; order details and dashboard product ranking use snapshots.
- `payments`: `id`, `order_id`, `method`, `amount`, `status`, `reference`, `created_at`; joined to customer order ledgers and summarized on the dashboard.
- `credit_approval_requests`: `id`, `customer_id`, `requested_by`, `requested_limit`, `current_limit`, `requested_terms_days`, `reason`, `status`, `created_at`, `reviewed_at`, `review_note`; source selects a related customer and subscribes to Realtime changes.
- `suppliers`: `id`, `company_name`, `contact_name`, `phone`, `email`, `address`, `tax_number`, `city`, `county`, `whatsapp`, `website`, `payment_terms`, `status`, `profile_completion_status`, `notes`, and other fields granted by the migration. Banking columns are explicitly revoked from browser roles.
- `purchase_orders`: `id`, `order_number`, `supplier_id`, `status`, `subtotal`, `tax`, `total`, `expected_at`, `created_at`; read-only listing joins supplier company name.
- `supplier_purchase_history`: `id`, `supplier_id`, `supplier_name_as_written`, `order_date`, `recorded_total`, `currency`, `source_scan`, `source_page`, `source_reference`, `order_description`, `quantity_notes`, `verification_status`.
- `supplier_purchase_history_items`: `id`, `history_id`, `product_id`, `item_description`, `quantity`, `line_total`, `quantity_unit`, `verification_status`; historical unit cost is derived only when line total and quantity are both valid.
- `supplier_product_catalogue`, `supplier_products`, and `price_history` are referenced for permission-protected historical/catalogue or cost-history reads; complete schemas are not present.
- `roles`, `permissions`, and `role_permissions` are used by the migration; `public.has_permission(text)` is called by frontend access helpers.

## Relationships evidenced by queries

`customers` → `orders` → `order_items` and `payments`; `suppliers` → `purchase_orders`; `suppliers` → `supplier_purchase_history` → `supplier_purchase_history_items` → `products`; `products` → `categories`, `inventory`, and `price_history`. These are query-level relationship hints only; FK constraints are not available for inspection.

## Write and transaction boundaries visible in source

- POS calls `complete_pos_sale_authorized` once with order, customer, staff, item, payment, and sale-mode arguments. Its SQL body and transaction/isolation guarantees are absent from the repository.
- Credit requests insert into `credit_approval_requests`; manager review calls `review_customer_credit_request`. The function body and self-approval enforcement cannot be verified from checked-in SQL.
- Customer, draft-product, and supplier forms issue direct Supabase inserts. Their effective authorization depends on live RLS/table grants not fully represented here.
- Purchase-order and supplier-history pages are read-only. Historical supplier rows do not update stock, payments, or current costs.

## Key entities

1. Product — catalogue identity, selling/cost fields, category, and status.
2. Inventory — per-product/warehouse quantities and reorder thresholds.
3. Customer — contact details and credit authorization attributes.
4. Order — sale totals, status, channel, and outstanding balance.
5. Order item — sale-time product snapshots, quantity, and price.
6. Payment — amount, method, reference, status, and order linkage.
7. Supplier — supplier profile with bank fields restricted from browser access by the migration.
8. Supplier purchase history — source-preserving historical batch and item records, distinct from live procurement/stock transactions.
