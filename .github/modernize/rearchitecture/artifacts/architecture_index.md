# DANTOWN SMART POS Architecture Index

## Inspection scope

Static inspection of the tracked `main` branch at commit `f47c264`. No source code, database records, or live schema were changed or queried. Database contracts below are limited to the columns, tables, and RPC signatures visible in source and the checked-in migration.

## Implementation Guide

This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.

### Global artifacts

- `unit_graph.yaml`
  - Who reads: all implementation workers.
  - Use for: active entry points, route/page boundaries, source anchors, signatures, dependencies, and shared references.
  - How to consume: find the assigned unit; `source_anchors` are discovery evidence, not implementation scope.
- `project-structure.md`
  - Who reads: all workers.
  - Use for: repository modules, frontend/backend boundaries, and routing layout.
- `tech-stack.md`
  - Who reads: all workers.
  - Use for: declared frameworks, packages, runtime constraints, and missing manifests.
- `data-model.md`
  - Who reads: workers changing database-backed behavior.
  - Use for: source-derived table/column usage and explicitly unknown schema details.
- `wire_contracts.yaml`
  - Who reads: workers calling Supabase, RPCs, or the FastAPI service.
  - How to read: filter `contracts` by `unit`; preserve request shapes and documented response handling.
- `shared_modules.yaml`
  - Who reads: units referencing shared helpers.
  - How to read: filter `modules` by `used_by_units`; per-unit `shared_refs.used_fields` is a whitelist.
- `cross_unit_state.yaml`
  - Who reads: units that share session, navigation, or persisted business state.
  - How to read: filter `flows` by `writer.unit` or `reader.unit`.

`migration_boundary.yaml` is omitted because this inspection contains no rewrite or migration request. `seams.yaml` is omitted because no deliberate partial-migration seam was declared or identified.

### Unit: `app-shell-workspaces`

- External trigger: the SPA at `/`; sidebar selection changes the active view in React state, not the URL.
- Must read:
  - `units/app-shell-workspaces/behavior.yaml` — sign-in, navigation, POS, and inline workspace behavior and side effects.
  - `units/app-shell-workspaces/bindings.yaml` — React/Vite bootstrap, session, navigation, and runtime configuration.
  - `units/app-shell-workspaces/unit_decomposition.yaml` — advisory split candidates only; `commit: false`.
- Relevant globals: `unit_graph.yaml`, `wire_contracts.yaml`, `shared_modules.yaml`, and `cross_unit_state.yaml`; filter rows by `app-shell-workspaces`.
- Before DONE report: read artifact paths; preserve the sale RPC and validation branches; identify unresolved database contracts; provide focused tests and build/runtime evidence.

### Unit: `business-dashboard`

- External trigger: Business Dashboard navigation state.
- Must read:
  - `units/business-dashboard/behavior.yaml`
  - `units/business-dashboard/bindings.yaml`
  - `units/business-dashboard/unit_decomposition.yaml`
- Relevant globals: filter SQL/RPC and shared-module rows by `business-dashboard`; filter state flows by writer/reader.
- Before DONE report: preserve live-query/error semantics and explicitly distinguish unavailable metrics from calculated values.

### Unit: `credit-customers`

- External trigger: Credit Customers or Credit Approvals navigation state.
- Must read:
  - `units/credit-customers/behavior.yaml`
  - `units/credit-customers/bindings.yaml`
  - `units/credit-customers/unit_decomposition.yaml`
- Relevant globals: filter RPC, table, permission, and shared-state rows by `credit-customers`.
- Before DONE report: preserve permission checks, request fields, manager RPC call, and read-only statement behavior; verify the database-side approval contract before changing it.

### Unit: `supplier-purchase-history`

- External trigger: Supplier Purchase History navigation state or supplier-profile history panel.
- Must read:
  - `units/supplier-purchase-history/behavior.yaml`
  - `units/supplier-purchase-history/bindings.yaml`
  - `units/supplier-purchase-history/unit_decomposition.yaml`
- Relevant globals: filter RPC, table, permission, and shared-module rows by `supplier-purchase-history`.
- Before DONE report: preserve read-only handling, source references, null dates/quantities, and calculated-unit-cost rules; verify the live RLS/schema contract.

### Unit: `fastapi-health`

- External trigger: `GET /` or `GET /api/health`.
- Must read:
  - `units/fastapi-health/behavior.yaml`
  - `units/fastapi-health/bindings.yaml`
  - `units/fastapi-health/unit_decomposition.yaml`
- Relevant globals: filter `wire_contracts.yaml` by `fastapi-health`.
- Before DONE report: preserve current response shapes and CORS behavior unless the task explicitly changes them; provide runtime endpoint evidence for backend changes.

## Completion evidence

Implementation workers should report `artifacts_read`, implemented `must_preserve` behaviors, unresolved/deferred contracts, and test/build/runtime evidence. These artifacts describe repository evidence only; they do not certify live RLS policies, database function bodies, or production deployment settings.
