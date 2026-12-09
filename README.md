# Profam

Profam is a private, mobile-friendly web app for a household's weekly meeting. The family can review shared income and expenses, discuss each person's weekly goal, and save a recap with follow-up actions.

## Family pilot

- The household owner invites adults by email and assigns child profiles to adults who can manage their goals.
- Adults record shared income and expenses in Indonesian rupiah and review totals for the selected week. Weeks run Monday through Sunday in `Asia/Jakarta`.
- Each person can have one weekly goal, with room to record progress, obstacles, and help needed.
- The meeting brings the ledger and goals together. The recap saves the totals discussed and carries open actions forward to later meetings.

## Development

The project is at the planning stage. Start with the [scaffold task](tasks/TODO/001-scaffold-the-app.md), which will add the development and build commands. The planned stack is TanStack Start with React and TypeScript in `apps/web/`, managed by pnpm workspaces, with Supabase for authentication and PostgreSQL.

- [Pilot requirements](docs/PRD.md) for product scope and release acceptance.
- [Tech stack](TECHTACKS.md) for tooling and monorepo layout.
- [Code conventions](docs/ARCHITECTURE.md) for feature layout, naming, and server boundaries.
- [MVP backlog](tasks/TODO/) and [task workflow](tasks/README.md) for implementation, review, and testing.
- [Contributor and agent instructions](AGENTS.md) for verification and commit conventions.
