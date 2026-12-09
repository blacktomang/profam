# 003 — Invite and manage adults

Priority: high

## Request

After 002, let the owner invite and remove adults from Family settings. See [Accounts and invitations](../../docs/PRD.md#accounts-and-invitations) and [Data and access rules](../../docs/PRD.md#data-and-access-rules).

The [email provider and sender address](../../TECHTACKS.md#before-implementation-and-launch) need confirmation before real delivery can be verified.

## Acceptance criteria

- [x] Only the owner can send role-bound email invitations, see pending and accepted invitations, resend expired invitations, and revoke pending ones. Links expire after seven days and resending invalidates the old link.
- [x] An invitee can sign up or sign in and join the correct household with the matching verified address. Accepting a link twice yields one membership. Expired, revoked, and mismatched invitations show a recovery path without exposing household data.
- [x] Only the owner can remove a member. Removal immediately ends access, including for an existing session, and preserves shared history. The owner can hide a departed member from new goals and assignments while their prior activity stays visible.

## Work log

- Implementation: Added owner-only invitation and adult management, invitation signup and acceptance, and configurable SMTP delivery. Database functions enforce role, matching verified email, expiry, revocation, replacement links, and idempotent acceptance. Removal preserves membership history and immediately denies household access.
- Review target: working tree against `f3a82d4`, including the invitation migration, Family settings UI, account continuation, and new Playwright flow.
- Verification pending: local Mailpit SMTP, invitation lifecycle, existing-session removal, and direct PostgREST checks. Confirm the external SMTP provider and verified sender during pilot readiness.
- Review findings: Add a direct account-switch path, cover revocation as the matching recipient, and verify that an expired invitation can be replaced. Document what to do after a cross-device confirmation that uses a fixed template URL.
- Rework: Added account switching that keeps the invitation, a matching-account revoked-link browser assertion, and a separate PostgreSQL scenario for expiry, seven-day renewal, and replacement.
- Re-review: Dedicated reviewer confirmed the account-switch, revoked-recipient, and expiration findings are resolved.
- Testing: Build, type check, lint, Vitest, Prettier, and three Playwright scenarios passed. The invitation scenario used local SMTP and covered signup continuation, mismatched and matching revoked users, resend and old-link rejection, repeat acceptance, non-owner access, removal, and retained history. The PostgreSQL fixture separately covered matching-recipient expiry and seven-day renewal.
- Pilot dependency: External delivery still needs the household's verified sender and provider configuration during task 008.
