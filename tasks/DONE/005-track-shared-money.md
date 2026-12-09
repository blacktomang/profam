# 005 — Track shared money

Priority: high

## Request

After 003, add manual income and expense entry from This week and a weekly ledger in Family money. See [Shared family ledger](../../docs/PRD.md#shared-family-ledger).

## Acceptance criteria

- [x] An active adult can enter income or expense with a short label, optional category, positive whole-rupiah amount, and date defaulting to today in `Asia/Jakarta`.
- [x] Adult members see the same transactions and income, expense, and net totals for the selected Monday–Sunday week. Verify the Jakarta Sunday-to-Monday boundary and an empty week.
- [x] Only the creator can correct or delete an entry. Deletion requires confirmation, totals reflect changes, and retrying a submission after a lost response or reload creates no duplicate.
- [x] Invalid entries show field-level errors and preserve input. Verify that a separate household cannot read or change these entries, including by direct request.

## Work log

- Implementation: Added transaction entry on This week, ledger totals and week navigation, creator-only corrections and confirmed deletion, exact integer aggregation, and browser-tab draft retries.
- Review target: working tree against `0a7c015`. Inspect the ledger migration, feature modules, routes, and expanded browser scenario.
- Verification pending: Jakarta midnight and totals unit tests, mobile invalid input and interrupted submission, correction visibility for two adults, deletion, and direct access from a second household.
- Review finding: Keep inline errors outside the wrapping labels so accessible names stay stable after validation.
- Rework: Moved errors outside the labels and kept them associated using `aria-describedby`.
- Re-review: Dedicated reviewer confirmed the inline error association and stable accessible name. Testing also prompted explicit labels for native controls, including the transaction type selector.
- Testing: Build, type check, lint, Vitest, Prettier, and the mobile Chromium suite passed. Checks cover Jakarta midnight, an empty week, exact large integer totals, field errors with retained input, a sent request whose response was lost and retried after reload, two-adult totals, creator-only correction and confirmed deletion, and separate-household isolation.
