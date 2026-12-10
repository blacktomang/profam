# Profam

Profam is a private, mobile-friendly web app for a household's weekly meeting. The family can review shared income and expenses, discuss each person's weekly goal, and save a recap with follow-up actions.

## Family pilot

- The household owner invites adults by email and assigns child profiles to adults who can manage their goals.
- Adults record shared income and expenses in Indonesian rupiah and review totals for the selected week. Weeks run Monday through Sunday in `Asia/Jakarta`.
- Each person can have one weekly goal, with room to record progress, obstacles, and help needed.
- The meeting brings the ledger and goals together. The recap saves the totals discussed and carries open actions forward to later meetings.

## Development

Use Node.js 24 and pnpm 11.25.0. Activate the pinned pnpm version with Corepack or install that version with npm.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm start
```

The development server defaults to port 3000. The production server also defaults to port 3000 and supports the `HOST` and `PORT` environment variables. Use separate ports if running both.

Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm format:check`. Run `pnpm exec playwright install chromium` from `apps/web` to install Chromium, then run `pnpm test:e2e` from the repository root after building. Set `PROFAM_CHROMIUM_PATH` to use an installed Chromium binary.

The install step runs Husky's setup through the root `prepare` script. The pre-commit hook runs Prettier through lint-staged, leaving unstaged edits in your working tree.

### Supabase development

Use a development Supabase project or run a local Supabase stack with the Supabase CLI and Docker. Set the variables in `apps/web/.env.example` for the server process using your development project URL and publishable key. For local development, use the values printed by `supabase status`. Run `supabase init` if the local CLI configuration has not been created, then `supabase start`. Set Auth's site URL and redirect allowlist to your app origin. Keep credentials and local overrides out of Git.

Put schema changes in versioned SQL files under `supabase/migrations/`. Run `supabase migration up --local` against a running local stack, or link a dedicated development project with `supabase link --project-ref PROJECT_REF` and apply the pending migrations using `supabase db push`.

- [Pilot requirements](docs/PRD.md) for product scope and release acceptance.
- [Tech stack](TECHTACKS.md) for tooling and monorepo layout.
- [Code conventions](docs/ARCHITECTURE.md) for feature layout, naming, and server boundaries.
- [MVP backlog](tasks/TODO/) and [task workflow](tasks/README.md) for implementation, review, and testing.
- [Contributor and agent instructions](AGENTS.md) for verification and commit conventions.

Set `AUTH_RECOVERY_SECRET` to a server-only random value of at least 32 characters (for example, from `openssl rand -hex 32`). Enable email confirmations for development and add `/auth/callback` on the exact `APP_ORIGIN` to Supabase's redirect allowlist. The default Supabase email templates use PKCE and must be opened in the browser that requested the link. A project that requires cross-device confirmation can use a token-hash template pointing to `{{ .SiteURL }}/auth/callback?type=email&token_hash={{ .TokenHash }}` for sign-up and `type=recovery` for password recovery. If an invited adult confirms through a fixed template URL, they can reopen their original invitation after confirmation.

For the production-build account check, start local Supabase with email confirmation and its mail catcher enabled. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ORIGIN=http://127.0.0.1:4173`, and `PROFAM_MAILPIT_URL=http://127.0.0.1:54324` in the shell. Allow `http://127.0.0.1:4173/auth/callback` in local Auth and use dummy accounts only.

Family invitation emails use SMTP. Set the server-only `INVITATION_DELIVERY_SERVICE_ROLE_KEY` to a Supabase service-role credential so only the mail server can record a definite rejection and unlock a five-minute retry. Set `INVITE_FROM_EMAIL` to your verified sender and provide the SMTP host, port, credentials, and security mode. Use `starttls` with a provider's STARTTLS submission port or `tls` with an implicit TLS port. Local development can use `local` with a loopback Mailpit SMTP listener and no credentials. For the invitation browser scenario, set `PROFAM_INVITE_MAILPIT_URL` to the Mailpit HTTP address that receives the invitation mail.

### Weekly meeting calendar emails

Apply the meeting schedule and calendar notification migrations before enabling delivery. Profam uses the invitation SMTP settings to send a recurring calendar invitation, an update when the schedule changes, and a cancellation when the timed schedule is cleared. The calendar client handles RSVP replies to the verified organizer address. Configure that address to receive replies.

Store `MEETING_REMINDER_SERVICE_ROLE_KEY` and a random `CRON_SECRET` as server secrets. The dispatcher stays disabled unless `MEETING_REMINDERS_ENABLED=true`. Verify local delivery with dummy accounts before configuring a hosted scheduler.
