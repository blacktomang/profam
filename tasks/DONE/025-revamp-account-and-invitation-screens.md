# 025 — Revamp account and invitation screens

Priority: normal

## Request

After tasks 018 and 019, carry the new Profam wordmark and visual style across the signed-out landing page, account screens, create-household flow, and invite acceptance. Follow the [account and invitation rules](../../docs/PRD.md#accounts-and-invitations).

## Acceptance criteria

- [x] Use a consistent entry layout for sign in, sign up, verification, recovery, household creation, and invite acceptance. Use the cow wordmark, near-white canvas, warm accents, and clear primary action with restrained illustration.
- [x] Make the next step obvious in pending, successful, expired, revoked, mismatched-email, and validation states. Preserve readable labels, focus indicators, and useful feedback on mobile and desktop.
- [x] Keep link proof, matching verified addresses, retry behavior, and household privacy intact. Verify the end-to-end account and invite journeys with dummy addresses and the local inbox, including expired and revoked links and an account from a different workspace.

## Work log

- Applied the shared wordmark, canvas, and entry cards to signed-out and account flows, household creation, and invitations.
- Self-review checked that auth proof parameters, matching-email flow, confirmation state, and private routes retain their existing server behavior.
- Chrome verified local signup and email verification, password recovery, wrong-email handling, revoked invitation, two invite acceptances, and separate-workspace isolation. A dedicated dummy expiry check verified the owner’s Expired label, recovery text at 320 CSS pixels, and the privacy of the household. The SQL fixture covered expired link replacement.
