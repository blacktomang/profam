# 017 — Secure verification and recovery links

Priority: high

## Request

Keep email previews read-only and clear the current browser session after successful account verification or password reset.

## Acceptance criteria

Isolated Supabase client; explicit completion; signed-out success and login button; failure preserves session; invitation continuity; template and legacy callback handling.

## Work log

- Queued against e27f45e.
- Implemented in working tree. Reviewing the invitation migrations and the corresponding settings, mail and account flows.
- Independent review completed. Reviewed corrections for lock ordering and expiry, trusted SMTP outcomes, mailbox validation, browser-session isolation and mobile dialog sizing.
- Tested the exact signup and recovery templates in local GoTrue with real dummy email, repeated GET previews, wrong and matching current sessions, explicit verification and password reset, sign-out, and login. Also exercised default PKCE mail. Flowless legacy codes direct users to request fresh mail. All five browser tests, ten unit tests, typecheck, lint and build passed. Production deployment must install both templates.
