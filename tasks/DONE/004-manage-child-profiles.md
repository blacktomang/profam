# 004 — Manage child profiles

Priority: high

## Request

After 003, let the household owner set up child profiles and assign them to adults from Family settings. See [Accounts and invitations](../../docs/PRD.md#accounts-and-invitations).

## Acceptance criteria

- [x] The owner can add a child profile by display name and assign it to an active adult in the same household. Only the owner can change assignments.
- [x] An active adult can edit a child profile assigned to them. The server rejects edits by an adult who is unassigned, has been removed, or belongs to another household.
- [x] A child profile has no sign-in or financial access. The family's list of people eligible for goals includes that profile for use by task 006.

## Work log

- Implementation: Added child profiles and owner assignments in Family settings. Active assigned adults can rename a profile. The read helper supplies child IDs and names for weekly goals, while profiles have no authentication capability.
- Review target: working tree against `f2dcb3c`, including the child migration, settings integration, and expanded browser scenario.
- Verification pending: production browser scenario and direct requests from an assigned, unassigned, removed, and separate-household adult.
- Review finding: The removal test must target the adult's record only, because the child's assignment also displays the adult's name.
- Rework: Scoped the removal locator to the exact name element in the adult record.
- Re-review finding: The assignment dropdown contains a matching option. Scope the removal locator to the Adults section, then rerun the browser scenario.
- Rework: The removal assertion now searches only the Adults section.
- Re-review: Dedicated reviewer confirmed the locator fix. Database authorization passed review, including concurrent assignment and member removal.
- Testing: Production build, type check, lint, Vitest, Prettier, and three mobile Chromium scenarios passed. The child scenario verified creation, assignment, the assigned adult's rename, and denied direct operations by an unassigned, removed, or second-household adult.
