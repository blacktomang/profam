# 026 — Revamp Profam email templates

Priority: normal

## Request

After tasks 018 and 019, align all pilot email templates with the new Profam design. Cover the [Supabase verification and recovery templates](../../supabase/templates/) and the [shared transactional email renderer](../../apps/web/src/server/profam-email.server.ts) used by household invitations and meeting reminders.

## Acceptance criteria

- [x] Give verification, password recovery, household invitation, and meeting reminder emails a consistent near-white canvas, warm oat accents, and clear cocoa action. Use the cow wordmark when it can display with a readable Profam text fallback. Update the email section of the design guide with the implemented treatment.
- [x] Retain the action wording and destination appropriate to each message. Preserve template variables, proof and invitation links, expiry behavior, HTML escaping, and any existing plain-text parts. Keep calendar invitations and RSVP behavior working.
- [x] Keep the email readable on narrow screens, with images blocked, and under client color inversion. Use email-compatible markup and system fonts. Verify the dummy messages in the local inbox and check representative desktop and mobile email clients when available.
- [x] Follow the visual templates through to their destinations with dummy records. Verify a matching invite and verification, a recovery link, and a meeting reminder link. Coordinate reminder delivery evidence with task 013. Keep production activation in the existing pilot checks.

## Work log

- Updated confirmation, recovery, invitation, and calendar email layouts with the same near-white, oat, and cocoa palette and accessible Profam branding.
- Self-review checked template variables, URL destinations, HTML escaping, plain-text parts, and the existing calendar RSVP attachment.
- Verified four refreshed message types in Mailpit. Measured the 320-pixel email layout with images blocked and previewed the calendar email at desktop width. The local scheduler sent 15 dummy calendar messages and a repeat dispatch claimed zero. The calendar email kept its RSVP request and opened the signed-in meeting. Task 013 tracks separate timed reminders and production activation.
- Calculated text and button contrast for the inline palette before and after full RGB inversion. The lowest ratios were 7.38:1 and 9.13:1, respectively. Client coverage was limited to the local inbox and browser mail previews.
