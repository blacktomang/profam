# 010 — Configure weekly meeting schedule

Priority: high

## Request

Let the owner set an optional weekly meeting schedule in Family settings. See [Weekly meeting](../../docs/PRD.md#weekly-meeting).

## Acceptance criteria

- [x] New and existing households work without a schedule. Household setup requires no scheduling fields.
- [x] The owner can set, change, or clear the weekday and optional time in Asia/Jakarta. The form suggests Monday at 7 p.m. and supports a weekday without a time.
- [x] Current adult members can read their schedule. Only the current household owner can write it, including through direct requests.

## Work log

- Implementation: Added owner-controlled weekday and optional time in Family settings. Existing and new households can remain unscheduled.
- Review target: Working tree against `f3fd179`. Scope is the schedule fields, settings integration, schedule migration and associated Playwright assertions.
- Review: Dedicated reviewer found no blocking issues. Added explicit browser coverage for the invited adult reading the saved schedule and a second household's denied read and write.
- Testing finding: The invitation test matched both the schedule save and invitation status. Scope the assertion to the invitation result.
- Re-review: Dedicated reviewer approved the scoped status locator and the adult and separate-household authorization checks.
- Testing: The migration applied to a disposable copy with the first six migrations. Production build, type check, lint, Vitest, Prettier, and all three browser scenarios passed. The mobile scenario verified set, read, add time, clear, adult read-only, and direct read and write isolation.
