# 015 — Bound invitation email delivery

Priority: high

## Request

Bound invitation email recipients, volume and retries.

## Acceptance criteria

One validated mailbox at database and SMTP boundaries; 20 attempts per household per rolling day; definite rejection permits retry after five minutes; uncertain delivery preserves expiry.

## Work log

- Queued against e27f45e.
- Implemented in working tree. Reviewing the invitation migrations and the corresponding settings, mail and account flows.
- Independent review completed. Reviewed corrections for lock ordering and expiry, trusted SMTP outcomes, mailbox validation, browser-session isolation and mobile dialog sizing.
- Verified single-recipient filtering, definite rejection, ambiguous SMTP completion, rolling quota and the privilege boundary. A real refused SMTP connection through the built app recorded the five-minute deadline. An immediate retry was blocked. Mailpit received one copy after a duplicate send. Deploy with the server-only invitation delivery credential.
