# Profam tech stack

This is the proposed stack for the family pilot in [the PRD](docs/PRD.md). The web scaffold pins its dependencies in the workspace lockfile. Provider configuration for the pilot is pending.
Follow the [application code conventions](docs/ARCHITECTURE.md) when implementing this stack.

| Area             | Proposed choice                                   | Pilot use                                                                                              |
| ---------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Web app          | TanStack Start with React, TypeScript, and Vite   | File-based routing, server-rendered pages, and typed server functions in one application               |
| Data             | Supabase PostgreSQL with versioned SQL migrations | Family-scoped records, database constraints, and atomic writes                                         |
| Sign-in          | Supabase Auth                                     | Verified adult email accounts, sign-in, and account recovery                                           |
| Invitation email | Transactional email service, provider open        | Deliver role-bound family invitation links. The app tracks expiry, revocation, resend, and acceptance. |
| Dates and time   | Day.js with UTC, Timezone, and IsoWeek plugins    | Date validation and formatting, Jakarta calendar weeks, and expiry checks                              |
| Hosting          | Cloudflare Workers                                | HTTPS for the pilot app and previews with test data                                                    |
| Monorepo         | pnpm workspaces                                   | One lockfile and workspace dependencies across apps and shared packages                                |
| Tooling          | ESLint, Prettier, Vitest, and Playwright          | Linting, formatting, application tests, and browser checks                                             |
| Git hooks        | Husky and lint-staged                             | Run Prettier on staged files automatically before each commit                                          |

## Monorepo layout

- `apps/web/` contains the TanStack Start pilot app. Its server functions handle the pilot backend.
- `apps/*` is for additional apps and deployable services. A standalone backend can go in `apps/api/` when needed.
- `packages/*` is for libraries shared across apps, such as validation schemas or UI components. Add packages when there is code to share.

Define `apps/*` and `packages/*` in the root `pnpm-workspace.yaml`. Pin pnpm in the root `package.json` and commit a single root `pnpm-lock.yaml`. Use `workspace:*` for dependencies between local packages.

Start with pnpm scripts. Turborepo is the recommended task runner when multiple apps or packages can benefit from dependency-ordered builds, tests, and caching. It works with the same pnpm workspace layout. [pnpm workspaces](https://pnpm.io/workspaces) · [Turborepo](https://turborepo.com/docs)

## Formatting

Keep a shared Prettier configuration at the workspace root and start with Prettier defaults. Use the root Husky pre-commit hook to run lint-staged with `prettier --write` on staged source, config, and Markdown files that Prettier supports. The hook should stage the formatted result while preserving unstaged edits, including edits in partially staged files. Document how the pnpm install step enables the hook in a fresh checkout.

## Design decisions for the pilot

- Use TanStack Router loaders for page data and TanStack Start server functions for database operations such as saving a ledger entry or meeting recap. Keep Supabase session handling tied to each request.
- Use the authenticated adult account and the current application membership record to authorize every server-side family operation. Use PostgreSQL row-level security to enforce family isolation on exposed tables. An invitation grants access only after the server checks the role-bound link, its status and expiry, and the verified email address.
- Use PostgreSQL constraints for membership, weekly goals, and weekly recaps. Use a database transaction for recap totals and initial follow-up actions. Give repeated submissions a stable request identifier where deduplication is needed.
- Store household ledger dates and week starts as PostgreSQL `date` values. Use Day.js to calculate Monday–Sunday weeks in `Asia/Jakarta` and to format household-facing dates. Store events such as invitation expiry as PostgreSQL `timestamptz` instants. Use integer rupiah for amounts.
- Keep email credentials and app secrets in provider-managed environment settings. Check that the selected database plan supports the backup and restore workflow, and test a restore before using real household records.

## Before implementation and launch

- Set the supported Node.js version and record dependency versions and setup commands when scaffolding the app.
- Choose the transactional email provider and sender address before testing email delivery in the pilot.
- Confirm hosting and database plans, including backup and restore, before the household uses the app with real records.
