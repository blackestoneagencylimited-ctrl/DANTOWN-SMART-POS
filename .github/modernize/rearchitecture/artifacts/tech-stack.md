# Existing Technology Stack

## Frontend

- Language: JavaScript and JSX; no TypeScript configuration is present.
- Runtime/build: Node.js/npm and Vite; no Node `engines` version is declared.
- UI: React `^19.3.1`, React DOM `^19.3.1`, Lucide React `^1.96.0`, and handwritten CSS.
- Data/auth: `@supabase/supabase-js` `^2.121.0`.
- PWA: `vite-plugin-pwa` `^2.0.0`; register type is `autoUpdate`.
- Build tooling: Vite `^8.4.5`, `@vitejs/plugin-react` `^6.3.1`, ESLint `^10.17.0`, `@eslint/js` `^10.0.1`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`, `globals` `^17.15.0`, `@types/react` `^19.3.4`, and `@types/react-dom` `^19.3.0`.
- Scripts: `dev`, `build`, `lint`, and `preview`; there is no `test` script. Three Node built-in test files are present and can be run directly with `node --test`.
- Routing/state: local component state in `App.jsx`; no router or global state library.
- Configuration: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and a legacy `VITE_SUPABASE_ANON_KEY` fallback. The browser client uses a publishable/anon key and persisted Supabase Auth sessions; no service-role key is needed by the frontend.

## Backend

- Language/framework: Python and FastAPI.
- The app declares version `1.0.0` in source. There is no tracked Python requirements, `pyproject.toml`, or other dependency manifest, so the reproducible framework/runtime version is not defined by the repository.
- `main.py` has FastAPI route decorators and CORS middleware only. Database, model, schema, and configuration modules are empty.
- CORS is restricted to the two local Vite origins; no production frontend origin is configured.

## Database and integrations

- Supabase PostgreSQL/PostgREST, Supabase Auth, Realtime subscription for credit-approval changes, and SQL RPC calls are used directly from the browser.
- No ORM mappings or database schema export are checked in. A single SQL migration is present for supplier/history permissions and product-label lookup.
- No payment provider, email provider, WhatsApp provider, message queue, or backend-to-Supabase service integration is present in tracked source.

## Packaging and deployment

- Vite builds the static frontend to `dist`; the PWA plugin generates the service worker and web manifest.
- No repository-owned Vercel configuration or CI/CD workflow is present. Frontend environment variables must be configured in the deployment environment.
