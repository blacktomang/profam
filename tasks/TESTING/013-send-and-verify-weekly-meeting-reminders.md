# 013 — Send and verify weekly meeting reminders

Priority: normal

## Request

After 011 and 012, send a separate reminder before each meeting. Production activation depends on the verified sender and hosted pilot checks in task 008.

## Acceptance criteria

- [x] Send an individual email to each active verified adult within the hour before the scheduled meeting. Skip untimed schedules, past meetings, weeks with saved recaps, and removed members.
- [ ] Use dummy accounts to verify delivery, deduplication, retries, rescheduling, removals, and the one-hour window across midnight. Verify how a calendar invitation displays RSVP options in Google Calendar.
- [ ] Verify the hosted scheduler and sender before enabling production calendar emails and reminders.

## Work log

- Task 026 verified the shared email design in the local inbox with calendar invitations. The local dispatch sent 15 dummy messages with RSVP attachments, and a repeat dispatch claimed zero. The email link opened the signed-in meeting.
- Implementation: Added hour-window `reminder` rows to `private.due_meeting_reminders()` and a reminder email without a calendar attachment. Saved recaps, removed members, and untimed schedules are excluded.
- Testing: Applied `20261230000100_meeting_hour_reminders.sql` locally. The SQL fixture skipped removed adults and saved recaps. A production server dispatch claimed 5 due messages, delivered a reminder and calendar invitation to `hour-reminder@example.test` in Mailpit, and a repeat dispatch claimed zero.
- Blocker: Google Calendar RSVP display and the hosted scheduler still need a verified production sender from task 008. Midnight-window coverage is implemented by timestamptz comparison but was not separately clock-shifted in this pass.
