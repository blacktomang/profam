# 005 — Track shared money

Priority: normal

## Request

After 003, add manual income and expense entry from This week and a weekly ledger in Family money. See [Shared family ledger](../../docs/PRD.md#shared-family-ledger).

## Acceptance criteria

- [ ] An active adult can enter income or expense with a short label, optional category, positive whole-rupiah amount, and date defaulting to today in `Asia/Jakarta`.
- [ ] Adult members see the same transactions and income, expense, and net totals for the selected Monday–Sunday week. Verify the Jakarta Sunday-to-Monday boundary and an empty week.
- [ ] Only the creator can correct or delete an entry. Deletion requires confirmation, totals reflect changes, and retrying a submission after a lost response or reload creates no duplicate.
- [ ] Invalid entries show field-level errors and preserve input. Verify that a separate household cannot read or change these entries, including by direct request.

## Work log
