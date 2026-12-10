# 016 — Confirm invitation cancellation

Priority: high

## Request

Show the deadline before an owner cancels an invitation.

## Acceptance criteria

Named recipient and Jakarta deadline; safe keyboard default and Escape; canceled state and race feedback; mobile layout.

## Work log

- Queued against e27f45e.
- Implemented in working tree. Reviewing the invitation migrations and the corresponding settings, mail and account flows.
- Independent review completed. Reviewed corrections for lock ordering and expiry, trusted SMTP outcomes, mailbox validation, browser-session isolation and mobile dialog sizing.
- Playwright on a narrow Pixel viewport passed for the recipient and WIB deadline, default focus, Escape, explicit cancellation, canceled status and wrong-account acceptance. The database race check passed. Production build, lint, typecheck and unit checks passed.
