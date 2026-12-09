# 001 — Scaffold the app

Priority: normal

## Request

Create the smallest runnable Profam app in `apps/web/` using the [pnpm monorepo layout](../../TECHTACKS.md#monorepo-layout), the [proposed stack](../../TECHTACKS.md), and the [pilot screens](../../docs/PRD.md#screens).

## Acceptance criteria

- [x] A fresh checkout can use documented pnpm commands to install dependencies, run the TanStack Start app, build it, and serve the production build. Record the supported Node.js version, pin pnpm, and check in the root workspace configuration and `pnpm-lock.yaml`.
- [x] The first route follows the [code conventions](../../docs/ARCHITECTURE.md) and opens in a narrow mobile browser. Strict TypeScript is enabled, type-check, lint, and test commands are available, and a browser smoke check reaches the app.
- [x] Add the shared Prettier configuration and document hook setup. Verify on a sample commit that the Husky pre-commit hook formats staged files through lint-staged and preserves unstaged edits, including in a partially staged file.
- [x] Document how to configure Supabase for development and apply SQL migrations. Provide an environment example with placeholders only.

## Work log

- Implementation: Set up the pnpm workspace, TanStack Start app, production Node server, shared formatting hook, and local Supabase setup instructions.
- Review target: working tree against `1e7b9f1`, including new scaffold files under `apps/web` and workspace tooling.
- Initial verification: production build, type check, lint, Vitest, and mobile Chromium smoke passed. Confirm the isolated sample commit and rerun the full checks after review.
- Review: Dedicated reviewer found no blocking issues and independently verified the dev route, type check, lint, and unit test. Updated the tech stack introduction to reflect the new scaffold.
- Testing: Frozen install passed in an isolated checkout. Production build, type check, lint, Vitest, Prettier, and Playwright mobile Chromium smoke passed. The isolated sample hook commit formatted the staged hunk and preserved the unstaged hunk and an unrelated untracked file.
- Next: Implement task 002 with the request-scoped Supabase client and household migration.
