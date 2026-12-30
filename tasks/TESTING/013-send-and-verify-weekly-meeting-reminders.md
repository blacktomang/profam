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
- Testing: `supabase/tests/meeting_hour_reminder_delivery.sql` passed against the local database. It covered the one-hour window, untimed schedules, removed adults, retries, rescheduling, saved recaps, and a Jakarta midnight crossing at 23:30 to 00:15. A production dispatch then delivered a calendar invitation and an hour reminder to `dispatch-hour@example.test` in Mailpit, and a repeat dispatch claimed zero. After an SMTP failure, both messages entered `retry` and a later dispatch delivered them. Rescheduling sent a new invitation and reminder. Removing the adult left zero due messages. The invitation ICS includes `ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION`.
- Testing: Google Calendar opened to a Sign in page, so RSVP Yes/No/Maybe display could not be checked without a signed-in inbox.
- Blocker: Google Calendar RSVP display still needs a real Google Calendar inbox. The hosted scheduler and verified production sender from task 008 are still required before production calendar emails and reminders can be enabled.
