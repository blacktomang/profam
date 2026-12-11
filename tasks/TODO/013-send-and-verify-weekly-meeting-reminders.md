# 013 — Send and verify weekly meeting reminders

Priority: normal

## Request

After 011 and 012, send a separate reminder before each meeting. Production activation depends on the verified sender and hosted pilot checks in task 008.

## Acceptance criteria

- [ ] Send an individual email to each active verified adult within the hour before the scheduled meeting. Skip untimed schedules, past meetings, weeks with saved recaps, and removed members.
- [ ] Use dummy accounts to verify delivery, deduplication, retries, rescheduling, removals, and the one-hour window across midnight. Verify how a calendar invitation displays RSVP options in Google Calendar.
- [ ] Verify the hosted scheduler and sender before enabling production calendar emails and reminders.

## Work log

- Task 026 verified the shared email design in the local inbox with calendar invitations. The local dispatch sent 15 dummy messages with RSVP attachments, and a repeat dispatch claimed zero. The email link opened the signed-in meeting.
- The separate timed reminder and hosted pilot activation remain open under this task.
