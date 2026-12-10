# 014 — Enforce invitation lifecycle

Priority: high

## Request

Enforce household membership and invitation lifetime in the database.

## Acceptance criteria

Owner only; one valid invitation per address for seven days; cancellation preserves expiry; expired invitations can be renewed; removal invalidates outstanding links; concurrent operations and legacy rows are safe.

## Work log

- Queued against e27f45e.
- Implemented in working tree. Reviewing the invitation migrations and the corresponding settings, mail and account flows.
- Independent review completed. Reviewed corrections for lock ordering and expiry, trusted SMTP outcomes, mailbox validation, browser-session isolation and mobile dialog sizing.
- Verified the complete migration against a copy of the pre-change dummy database. Rolled-back SQL tests passed for removal, stale and expired links, rejoining, direct RPC permissions and cooldowns. Twelve simultaneous sends authorized one invitation. Concurrent acceptance and cancellation produced one winner.
