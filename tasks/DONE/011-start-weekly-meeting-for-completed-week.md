# 011 — Start weekly meeting for the completed week

Priority: high

## Request

After 010, show the next scheduled meeting and use Jakarta calendar dates when an adult starts a weekly meeting.

## Acceptance criteria

- [x] Weekly meeting shows the next scheduled day and optional time. It works when no schedule is set.
- [x] Start weekly meeting checks the date on the server and opens the most recent completed Monday–Sunday week in Asia/Jakarta, including at the Sunday-to-Monday boundary.
- [x] Adults can start early or catch up later, and the week picker still opens earlier recaps.

## Work log

- Implementation: Added a server-checked Start weekly meeting action and next-occurrence display.
- Review target: Working tree against `9f61e4c`, including the date helpers, start control and mobile browser assertions.
- Review finding: The invited-adult browser assertion still expected a day-only schedule after the owner saved 19:00. Review also requested explicitly testing Start when there is no schedule.
- Rework: Added the unscheduled start assertion and expect the saved timed label for an invited adult.
- Re-review: Dedicated reviewer approved the corrected timed label and the unscheduled Start check.
- Testing: Build, type check, lint, Prettier, seven unit tests, and all three browser scenarios passed. The suite covers the Jakarta week boundary and near-midnight schedule, starting with and without a schedule, and opening prior recaps.
