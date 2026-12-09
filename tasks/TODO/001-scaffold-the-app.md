# 001 — Scaffold the app

Priority: normal

## Request

Create the smallest runnable Profam app in `apps/web/` using the [pnpm monorepo layout](../../TECHTACKS.md#monorepo-layout), the [proposed stack](../../TECHTACKS.md), and the [pilot screens](../../docs/PRD.md#screens).

## Acceptance criteria

- [ ] A fresh checkout can use documented pnpm commands to install dependencies, run the TanStack Start app, build it, and serve the production build. Record the supported Node.js version, pin pnpm, and check in the root workspace configuration and `pnpm-lock.yaml`.
- [ ] The first route follows the [code conventions](../../docs/ARCHITECTURE.md) and opens in a narrow mobile browser. Strict TypeScript is enabled, type-check, lint, and test commands are available, and a browser smoke check reaches the app.
- [ ] Add the shared Prettier configuration and document hook setup. Verify on a sample commit that the Husky pre-commit hook formats staged files through lint-staged and preserves unstaged edits, including in a partially staged file.
- [ ] Document how to configure Supabase for development and apply SQL migrations. Provide an environment example with placeholders only.

## Work log
