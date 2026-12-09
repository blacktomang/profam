# 012 — Send weekly meeting calendar invitations

Priority: high

## Request

After 010, give active adults a recurring calendar invitation without connecting their calendar accounts.

## Acceptance criteria

- [x] Setting a timed schedule queues an individual 15-minute recurring calendar invitation for each active verified adult. A new adult receives the invitation after joining. A schedule with only a weekday sends no calendar invitation.
- [x] The invitation includes the title, organizer, Jakarta schedule, a protected meeting link, and standard RSVP fields. Calendar apps handle Yes, No, and Maybe replies to the organizer.
- [x] An update or cancellation uses the original event ID. Active adults can download the event from Weekly meeting. Removed adults receive no new mail. A repeated job does not send the same calendar change twice.

## Work log

- Implementation: Added the protected recurring calendar download and individual RSVP-capable calendar mail. The delivery records deduplicate each schedule revision and the event ID stays stable across changes.
- Review target: Working tree against `dbaec09`, including the calendar migration, protected dispatcher, calendar download, and associated tests.
- Review finding: A stopped process could strand a claim before SMTP. Recover expired pre-send claims while guarding against replay after an ambiguous SMTP outcome.
- Rework: Added expiring pre-send claims and a fenced transition to sending. Expired sends are marked uncertain and do not get replayed.
- Re-review: Dedicated reviewer approved the pre-send lease and the transition that fences expired or uncertain claims. The MIME lifecycle passed in local Mailpit.
- Testing: Migration applied in the disposable database. Production build, type check, lint, eight unit tests, Prettier, and three Playwright scenarios passed. The browser checked the recurring download, anonymous access, and denied direct claim access. The local scheduler and Mailpit verified MIME requests, same-UID revisions and cancellation, late-joining adults, removed members, and deduplication. The SQL regression verified pre-send claim recovery and uncertainty fencing. Google Calendar RSVP display and hosted activation remain part of task 013.
