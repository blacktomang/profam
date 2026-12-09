# 002 — Sign in and create a household

Priority: high

## Request

After 001, let the first adult create a household through the managed [account flow](../../docs/PRD.md#accounts-and-invitations). Implement it using the [code conventions](../../docs/ARCHITECTURE.md) so later features have a working example of how routes, feature code, and server functions fit together.

## Acceptance criteria

- [x] An adult can sign up, verify their email, sign in, sign out, and recover their account using Supabase Auth.
- [x] A verified adult can create a household and becomes its owner. A repeated creation submission does not create a second household or membership.
- [x] Gate household access on current membership on the server, with row-level security on exposed tables. An unverified user cannot create a household, and a signed-in nonmember cannot retrieve household data through a direct URL or request.

## Work log

- Implementation: Added Supabase email verification, sign-in, sign-out, password recovery, and a protected household route. Added the household and membership migration with row-level security and atomic, idempotent creation.
- Review target: working tree against `f59ba94`, including the new account and household files, migration, and Playwright scenarios.
- Initial verification: type check, lint, and Vitest passed. Run the production browser suite against local Supabase after applying the migration.
- Review finding: Password reset needed a short-lived, session-bound recovery proof and a negative check for ordinary sign-in. Return to implementation and re-review the fix before testing.
- Rework: Recovery now requires a successful Supabase recovery callback and a signed, expiring proof bound to the validated session. Added a negative browser assertion for an ordinary signed-in session.
- Re-review: Dedicated reviewer confirmed the recovery finding is resolved and found no remaining blocking issues.
- Testing: Production build, type check, lint, Vitest, and Prettier passed. Playwright passed signup, real confirmation and recovery email links in local Mailpit, sign-in and sign-out, rejection of ordinary-session reset, repeat household creation, and household isolation in a second mobile browser and through PostgREST. A PostgreSQL check with an unverified dummy user's authenticated role rejected household creation.
- Local test environment: GoTrue, PostgREST, and Mailpit backed by PostgreSQL 17. The managed project and external email sender remain pending for pilot readiness.
