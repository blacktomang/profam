# Profam

Profam is a private, mobile-friendly web app for a household's weekly meeting. The family can review shared income and expenses, discuss each person's weekly goal, and save a recap with follow-up actions.

## Open Agentic Web demo

The weekly meeting copilot is published as an Open Agentic Web site:

- Demo UI: `/copilot`
- Manifest: `/agent-manifest.json`
- Runtime: `/agent-runtime.js`
- Peer link map: `/links.json`

The copilot can run in deterministic local mode with no key. Optional BYOK settings stay in the browser and are not sent to Profam’s server. Household copilot routes still require membership.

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

### Deploy the web app on Cloudflare Workers

Connect the repository in Workers Builds and use the repository root, Node.js 24, and pnpm 11.25.0. Set the build command to `NITRO_PRESET=cloudflare-module pnpm build` and the deploy command to `npx wrangler@4 deploy --config apps/web/.output/server/wrangler.json`. Nitro generates the Worker entry point and static asset configuration together.

Use [the environment example](apps/web/.env.example) for the Worker's runtime variables and secrets. Set `APP_ORIGIN` to the public HTTPS Worker URL or custom domain and use that origin in Supabase Auth. Store service-role keys, SMTP credentials, and the optional cron bearer secret as encrypted Worker secrets. Use a verified SMTP provider that accepts TLS on port 465. Check signup and an invitation to a dummy recipient on the deployed Worker before enabling pilot mail.

### Supabase development

With Docker running, use `pnpm dev:local` from the repository root to start Supabase and the app together. Open [Profam](http://127.0.0.1:3000) and [Mailpit](http://127.0.0.1:54324). Sign up with a dummy address such as `adult@example.test` and use the links in Mailpit to verify the account, accept an invitation, or reset a password. Local Auth and household invitations both deliver to Mailpit. The app launcher supplies the local Supabase and SMTP settings automatically.

The first run downloads the Supabase container images. If the local stack was already running when the configuration changed, run `pnpm exec supabase stop` once before starting it again to apply the new settings. Stopping the stack preserves its data.

Use `pnpm db:start` to start Supabase alone or `pnpm exec supabase stop` to stop it. To develop against a separate Supabase project, set the variables in `apps/web/.env.example`, configure Auth's site URL and redirect allowlist, and use `pnpm dev`. Keep credentials and local overrides out of Git.

Put schema changes in versioned SQL files under `supabase/migrations/`. Run `pnpm exec supabase migration up --local` against a running local stack, or link a dedicated development project with `pnpm exec supabase link --project-ref PROJECT_REF` and apply the pending migrations using `pnpm exec supabase db push`.

- [Pilot requirements](docs/PRD.md) for product scope and release acceptance.
- [Tech stack](TECHTACKS.md) for tooling and monorepo layout.
- [Code conventions](docs/ARCHITECTURE.md) for feature layout, naming, and server boundaries.
- [MVP backlog](tasks/TODO/) and [task workflow](tasks/README.md) for implementation, review, and testing.
- [Contributor and agent instructions](AGENTS.md) for verification and commit conventions.

Enable email confirmations and add the exact HTTPS callback path on `APP_ORIGIN` to the Supabase Auth redirect allowlist. In Auth email templates, install [Confirm signup](supabase/templates/confirmation.html) and [Reset password](supabase/templates/recovery.html). Both link directly to the app so opening a message or previewing its link leaves the token usable. Explicit confirmation or a successful password reset signs this browser out and shows a login button. The callback preserves household invitations. Older PKCE links without a flow parameter require a fresh email.

For the production-build account check, start local Supabase with email confirmation and its mail catcher enabled. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ORIGIN=http://127.0.0.1:4173`, and `PROFAM_MAILPIT_URL=http://127.0.0.1:54324` in the shell. Allow `http://127.0.0.1:4173/auth/callback` in local Auth and use dummy accounts only.

Family invitation emails use SMTP. Set the server-only `INVITATION_DELIVERY_SERVICE_ROLE_KEY` to a Supabase service-role credential so only the mail server can record a definite rejection and unlock a five-minute retry. Set `INVITE_FROM_EMAIL` to your verified sender and provide the SMTP host, port, credentials, and security mode. Use `starttls` with a provider's STARTTLS submission port or `tls` with an implicit TLS port. Local development can use `local` with a loopback Mailpit SMTP listener and no credentials. For the invitation browser scenario, set `PROFAM_INVITE_MAILPIT_URL` to the Mailpit HTTP address that receives the invitation mail.

### Weekly meeting calendar emails

Apply the meeting schedule and calendar notification migrations before enabling delivery. Profam uses the invitation SMTP settings to send a recurring calendar invitation, an update when the schedule changes, and a cancellation when the timed schedule is cleared. The calendar client handles RSVP replies to the verified organizer address. Configure that address to receive replies.

Store `MEETING_REMINDER_SERVICE_ROLE_KEY` and a random `CRON_SECRET` as server secrets. The dispatcher stays disabled unless `MEETING_REMINDERS_ENABLED=true`. Verify local delivery with dummy accounts before configuring a hosted scheduler.
