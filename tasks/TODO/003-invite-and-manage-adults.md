# 003 — Invite and manage adults

Priority: normal

## Request

After 002, let the owner invite and remove adults from Family settings. See [Accounts and invitations](../../docs/PRD.md#accounts-and-invitations) and [Data and access rules](../../docs/PRD.md#data-and-access-rules).

The [email provider and sender address](../../TECHTACKS.md#before-implementation-and-launch) need confirmation before real delivery can be verified.

## Acceptance criteria

- [ ] Only the owner can send role-bound email invitations, see pending and accepted invitations, resend expired invitations, and revoke pending ones. Links expire after seven days and resending invalidates the old link.
- [ ] An invitee can sign up or sign in and join the correct household with the matching verified address. Accepting a link twice yields one membership. Expired, revoked, and mismatched invitations show a recovery path without exposing household data.
- [ ] Only the owner can remove a member. Removal immediately ends access, including for an existing session, and preserves shared history. The owner can hide a departed member from new goals and assignments while their prior activity stays visible.

## Work log
