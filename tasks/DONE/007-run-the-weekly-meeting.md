# 007 — Run the weekly meeting

Priority: high

## Request

After 005 and 006, bring the shared ledger and goals into the [weekly meeting](../../docs/PRD.md#weekly-meeting), with a recap and follow-up actions.

## Acceptance criteria

- [x] Adults can open the current or a previous Jakarta week and see shared money totals, goals and updates, and all three PRD discussion prompts in one view.
- [x] Save one short recap per household and week, with up to three optional follow-up actions assigned to adult members. Save the recap, discussed income and expense totals, and actions together. Retrying cannot create a second recap, and a failed save preserves entered text.
- [x] Revisiting the recap shows its saved totals even after ledger corrections. Later meetings show still-open actions from earlier weeks, and adult members can mark them done.

## Work log

- Implementation: Added current and past meeting views with shared totals, goals, progress notes, discussion prompts, saved recaps, and follow-up actions. A database transaction records the discussed totals and actions together, checks for stale totals, and makes retries safe.
- Review target: working tree against `dd086e0`, including the meeting migration, route, feature files, and expanded mobile browser scenario.
- Verification pending: production suite covering an atomic failed save, stale-ledger retry with preserved input, durable saved totals, and completion of an earlier action.
- Review findings: A competing saved recap must leave the local draft visible until the adult chooses to open the saved recap. A departed assignee must clear the dropdown and require a deliberate replacement.
- Rework: A conflicting recap leaves the draft in place and offers an explicit way to view the saved recap. Assignee dropdowns are controlled and clear removed adults while keeping action descriptions.
- Re-review: Dedicated reviewer confirmed that conflicts keep the draft and that a removed assignee requires a deliberate replacement.
- Testing: Production build, type check, lint, Vitest, Prettier, and three mobile Chromium scenarios passed. Coverage includes transaction rollback, conflicting and repeated saves, draft retention when totals or membership change, historical snapshot totals after ledger correction, earlier actions, and cross-household denial.
