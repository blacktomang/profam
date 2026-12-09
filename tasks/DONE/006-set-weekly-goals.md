# 006 — Set weekly goals

Priority: high

## Request

After 004, let the family record and update goals from This week. See [Weekly goals](../../docs/PRD.md#weekly-goals).

## Acceptance criteria

- [x] Each person can have one family-visible goal per Jakarta week, with a title, optional next step, and status of planned, in progress, or done. The database enforces one goal per person and week.
- [x] Adults manage their own goals. Only currently assigned adults can manage a specific child's goals. An update can capture what happened, lessons, obstacles, and any help needed, with no update required.
- [x] The owner of an open goal, or an authorized adult for a child goal, can set it again next week with a revised next step. The previous week's goal and update remain visible.

## Work log

- Implementation: Added family-visible weekly goals, structured progress notes, adult and assigned-child editing, and carry-forward with a revised next step. The database enforces one goal per person and week and retains the previous entry.
- Review target: working tree against `0f3815f`, including the goals migration, This week integration, and browser coverage.
- Verification pending: adult and child goal flows, authority checks, carry-forward conflict, and old-week preservation.
- Review finding: Resolve the Jakarta week once for both goals and ledger totals, including requests near the Sunday-to-Monday boundary. Add a direct negative child-goal authorization check.
- Rework: A single authorized overview request resolves the Jakarta date and week once, then reads both features for that week. Added a direct write check for the unassigned owner.
- Re-review: Dedicated reviewer confirmed the shared week resolution and direct test of unassigned child-goal access.
- Testing finding: The progress-note assertion matched both the published note and the editor. Scope the assertion to the published definition, then rerun the browser flow.
- Final re-review: Dedicated reviewer confirmed the published-note locator.
- Testing: Production build, type check, lint, Vitest, Prettier, and three mobile Chromium scenarios passed. Browser and API checks covered adult goal updates, assigned-child goals, denial of unassigned and second-household writes, and carry-forward without overwriting either week's existing data.
