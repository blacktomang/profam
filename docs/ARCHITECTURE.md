# Profam code conventions

Organize the TanStack Start app by feature. Keep route files small and put a feature's UI, validation, and server operations close together. Use the first implemented feature as the reference for subsequent work.

## File layout

```text
apps/web/
  src/
    routes/                         # TanStack routes, loaders, and callbacks
    features/
      ledger/
        transaction-form.tsx        # Feature UI
        transaction-input.ts        # Input shape and reusable validation
        ledger-functions.ts         # createServerFn entry points
        ledger.server.ts            # Server-only queries or business logic when needed
    components/                     # UI shared across web features
    server/                         # Shared request auth and Supabase infrastructure
  e2e/                              # Playwright scenarios
```

- Follow TanStack Router's filename conventions under `routes/`. Elsewhere use `kebab-case` filenames, `PascalCase` for React components and types, and `camelCase` for functions and variables. Prefer named exports for application modules and follow the framework's required exports at entry points.
- Use strict TypeScript. Derive types from schemas or existing contracts when available. Validate untrusted values at the boundary before using them. Use function components and plain functions as the default.
- Keep code in its feature until another feature needs it. Move shared web UI into `components/` and common server infrastructure into `server/`. Extract a workspace package under `packages/` when another app needs the code. Create files and layers as their responsibilities emerge.

## Requests and data

- Read page data in route loaders and call TanStack Start server functions for protected data. Submit writes through `createServerFn`. Keep routing, navigation, and presentation in the route or feature UI. Use server routes for HTTP callbacks such as authentication redirects.
- Each protected server operation validates input, gets the session for the current request, and checks current workspace membership and any required role, ownership, or child assignment. Scope database operations to the authorized workspace. Use Supabase row-level security as an additional boundary on exposed tables.
- Keep secrets and privileged database clients in server-only modules. Use `.server.ts` for those modules and TanStack Start's server-only protection at the boundary. Route components and loaders that can run in the browser call the server-function interface.
- Use database constraints for uniqueness and transactions for writes that must succeed together. Return only the fields the UI needs. Return safe, structured validation and conflict errors to forms and keep entered values on failure.
- Import the configured Day.js instance from `apps/web/src/dates.ts` for application date calculations and formatting. Treat date-only values as calendar days and convert stored timestamps to `Asia/Jakarta` for household-facing dates.
- Use one set of helpers for Jakarta calendar weeks and integer rupiah formatting once the ledger introduces them. Reuse those helpers in goals and meetings so all three features show the same week and amounts.

For example, the ledger route loads a week's entries through a ledger server function. `TransactionForm` calls the ledger write function, which validates the amount, checks workspace access, and saves the entry. On success, the UI refreshes the route data so the list and totals agree.

## CSS loading

- Keep typography, the app shell, forms, buttons, and shared layout styles in the global [styles.css](../apps/web/src/styles.css).
- Put feature-specific rules next to their components, use feature-specific class names, and import each stylesheet with `?url&no-inline`. Render a React stylesheet link with `precedence={featureStylePrecedence}` so server-rendered HTML includes the stylesheet and Vite emits a separately cacheable asset. [Money totals component](../apps/web/src/features/ledger/ledger-summary.tsx)
- In each consuming route, return `loadFeatureStyles([featureCss], preload)` from `beforeLoad`. The helper waits for styles before client navigation swaps the screen, reuses loaded stylesheets, and skips stylesheet requests during intent preloads. [Family money route](../apps/web/src/routes/family.$householdId.money.tsx)
- Verify the production build by loading the route directly with JavaScript disabled and then navigating to it with a delayed stylesheet response. Check that an unrelated route skips the feature CSS and that returning to the feature reuses the loaded stylesheet. [Playwright stylesheet regression test](../apps/web/e2e/styles.spec.ts)

## UI and verification

- Reuse the app shell, form controls, and status messages once established. Use the same loading, empty, error, and save feedback patterns across features. Use native labels and controls where possible and keep the main flows usable on narrow screens.
- Colocate unit tests with the code they cover using `*.test.ts` or `*.test.tsx`. Put browser flows under `apps/web/e2e/`. Cover business rules and user-visible behavior with the existing test tools.
- Run the project's type check, lint, and Prettier scripts. During review, check that the change reuses existing conventions and maintains the route, feature, and server boundaries. Update this guide and show the new pattern in code when a deliberate convention change is needed.
