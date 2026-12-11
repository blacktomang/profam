# 024 — Revamp Family settings

Priority: normal

## Request

After task 019, restyle Family settings with the shared household design. Follow the pilot rules for [accounts, invitations, and child assignments](../../docs/PRD.md#accounts-and-invitations) and [meeting schedules](../../docs/PRD.md#weekly-meeting).

## Acceptance criteria

- [x] Group invite status and actions, active adults, child profiles and assignments, and meeting scheduling in distinct, easy-to-scan sections. Use the same near-white canvas, warm accents, rounded surfaces, and controls as the home page.
- [x] Keep invitation deadlines readable in Jakarta time and keep cancellation and removal confirmations explicit. Keep current pending, expired, accepted, and revoked states readable without relying on color.
- [x] Preserve the owner and assigned-adult permissions, membership removal behavior, and meeting schedule behavior. Verify allowed and unavailable controls with dummy accounts, including a separate household.
- [x] Check narrow mobile layouts and desktop keyboard use with long names, long email addresses, empty sections, form errors, and visible confirmation results.

## Work log

- Applied the shared canvas, framed records, and readable status accents to adult access, invitations, child profiles, and the meeting schedule.
- Self-review checked owner and member controls, Jakarta expiration text, native confirmation focus, and long recipient addresses.
- Chrome verified pending, expired, canceled, and accepted invitations, long addresses, child assignments, owner and member schedule permissions, and immediate loss of access after removal. Local SQL passed the expiry and replacement checks.
