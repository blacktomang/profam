# AGENTS.md

Use [the pilot PRD](docs/PRD.md) for product scope and release acceptance. Use [TECHTACKS.md](TECHTACKS.md) for the proposed stack and technical decisions.
Follow the [code conventions](docs/ARCHITECTURE.md) for file layout, naming, UI, and server boundaries. Use the first existing feature that matches the work as a reference.
For the Profam visual revamp, use the [approved design direction and mobile and desktop references](design.md#approved-revamp-direction) alongside tasks 018–026.
Use the [task workflow](tasks/README.md) for work received through the agent queue. Automatically commit task changes locally after review and all applicable acceptance checks pass.

## Pilot scope

- Build for a private, mobile-friendly pilot with one household. Deliver account and invitation flows first, then the shared ledger, then weekly goals, meeting recaps, and follow-up actions.
- Use `Asia/Jakarta` for household dates and Monday–Sunday weeks. Store transaction amounts as positive whole Indonesian rupiah, with income or expense recorded separately.
- Let the household owner assign child profiles to active adults. Check the assignment on the server before letting an adult manage a child profile or its goals. Children have no sign-in or financial access.
- Keep personal finance, routines, longer-term goals, and feedback in the post-pilot backlog.

## Data and access

- Scope family records to their workspace. Check current membership and role on the server for every family read and write, and check ownership where the PRD requires it. Removing a member must end access immediately and preserve shared history.
- Make invitation acceptance and transaction submission safe to retry. Enforce one goal per person per week and one recap per family per week in the database. Save a recap, its discussed totals, and its initial actions together. Later ledger edits must preserve those saved totals.
- Use dummy accounts and transactions in tests and previews. Keep credentials and real household records out of the repository.

## Working and verifying

- Use pnpm for JavaScript dependencies and scripts. Keep the pilot web app under `apps/web/`, add other deployable apps under `apps/`, and put shared libraries under `packages/` when needed.
- Read the relevant PRD section before making changes. Work in milestones that can be checked independently and use established repository commands as they become available.
- For changes to access, verify with two invited adults and a separate workspace. For ledger or meeting changes, check the Jakarta week boundary and relevant repeat or failure paths. Verify the main flows on a narrow mobile viewport.
- At each verified milestone in a long task, record the completed work, checks run, and next action in the task file. For work outside the queue, keep that checkpoint in the Codex chat.

## Commits

- Use `fix: <description>`, `feat: <description>`, `chore: <description>`, or `refactor: <description>`. Use a short imperative phrase that names the change directly, such as `fix: prevent duplicate ledger entries`.
- Keep one independently revertible change per commit where practical. Split unrelated fixes, features, refactors, and maintenance changes. Keep tests and migrations with the behavior they support when splitting them would leave a broken commit.
- Format changed files with Prettier before review and testing. Let the pre-commit hook run Prettier on staged files for every commit. Preserve unrelated files and unstaged edits.
