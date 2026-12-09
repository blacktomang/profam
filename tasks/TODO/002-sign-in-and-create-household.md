# 002 — Sign in and create a household

Priority: normal

## Request

After 001, let the first adult create a household through the managed [account flow](../../docs/PRD.md#accounts-and-invitations). Implement it using the [code conventions](../../docs/ARCHITECTURE.md) so later features have a working example of how routes, feature code, and server functions fit together.

## Acceptance criteria

- [ ] An adult can sign up, verify their email, sign in, sign out, and recover their account using Supabase Auth.
- [ ] A verified adult can create a household and becomes its owner. A repeated creation submission does not create a second household or membership.
- [ ] Gate household access on current membership on the server, with row-level security on exposed tables. An unverified user cannot create a household, and a signed-in nonmember cannot retrieve household data through a direct URL or request.

## Work log
