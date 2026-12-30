# 008 — Verify pilot readiness

Priority: normal

## Request

After 007, verify the complete pilot before using real household records. See [Data and access rules](../../docs/PRD.md#data-and-access-rules) and [Release acceptance](../../docs/PRD.md#release-acceptance).

Confirm the hosting and database plans and backup capability before deploying the pilot with real records. Use dummy accounts and records for these checks.

## Acceptance criteria

- [ ] Run the production build and smoke-test it over HTTPS against a persistent database. Verify account recovery and invitation delivery with the configured sender.
- [ ] On two phones, verify that adults can join the same household, see corrected shared totals, update goals, reopen a past recap, and mark a past action done. The five pilot screens show readable empty states, visible save results, and recoverable errors where applicable.
- [x] Verify that uninvited and removed adults cannot read or write household data, including by direct request. Use dummy transactions in a second workspace to confirm isolation.
- [x] Back up the application data and successfully restore it to a safe test database before introducing real household records. Record the backup and restore procedure and verification result.

## Work log

- Local production Playwright suite passed 9 flows, including second-household isolation and invitation acceptance.
- Backup: `pg_dump` of the local Supabase database to `/tmp/profam-backup/profam.dump`, then `pg_restore` into `profam_restore`. Application table counts matched: 15 households and 6 recaps. Restore reported expected permission warnings for Supabase system grants.
- Rechecked on 30 Dec 2026: the production build answered over local HTTPS at `https://127.0.0.1:4443` against the persistent local Supabase database. `/`, `/account`, and `/copilot` returned 200, the public manifest loaded, and an unauthenticated household URL redirected to `/account`. Chrome and WebKit Playwright suites each passed 9 flows, including account recovery, invitation delivery through the local Mailpit sender, and second-household isolation.
- HTTPS smoke: a dummy owner recovered access from an HTTPS reset link, signed back in, invited a second dummy adult, and that adult joined the same household over `https://127.0.0.1:4443`. Mailpit delivered both the recovery and invitation messages from the local sender.
- Blocker: a public HTTPS host with a configured production sender, and two physical phones, are still required before this task can close. Do not use real household records yet.
