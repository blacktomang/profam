# 008 — Verify pilot readiness

Priority: normal

## Request

After 007, verify the complete pilot before using real household records. See [Data and access rules](../../docs/PRD.md#data-and-access-rules) and [Release acceptance](../../docs/PRD.md#release-acceptance).

Confirm the hosting and database plans and backup capability before deploying the pilot with real records. Use dummy accounts and records for these checks.

## Acceptance criteria

- [ ] Run the production build and smoke-test it over HTTPS against a persistent database. Verify account recovery and invitation delivery with the configured sender.
- [ ] On two phones, verify that adults can join the same household, see corrected shared totals, update goals, reopen a past recap, and mark a past action done. The five pilot screens show readable empty states, visible save results, and recoverable errors where applicable.
- [ ] Verify that uninvited and removed adults cannot read or write household data, including by direct request. Use dummy transactions in a second workspace to confirm isolation.
- [ ] Back up the application data and successfully restore it to a safe test database before introducing real household records. Record the backup and restore procedure and verification result.

## Work log
