# 030 — Prepare public hackathon hosting

Priority: normal

## Request

After 027, 028, and 029, make the agentic site publicly reachable for the Open Agentic Web Challenge. The submission needs a public HTTPS URL that serves the conforming JSON, runtime, and copilot interface.

Use dummy household data only. Keep real household records and visitor API keys out of the repository and the public demo. Record any missing hosting credentials as a blocker instead of inventing a public URL.

## Acceptance criteria

- [x] Add an open-source license file and a short README section that points to `/copilot`, `/agent-manifest.json`, `/agent-runtime.js`, and the BYOK settings.
- [ ] Deploy or otherwise publish an HTTPS preview that serves the copilot UI and the public agent artifacts with CORS for cross-origin GET.
- [ ] From a second origin or a direct browser fetch, confirm that the public manifest, network definition, runtime, and `links.json` load without authentication.
- [x] Confirm the public demo can complete one read action and one confirmed draft without a visitor key, and that household routes still require membership.
- [x] Record the public URL, license, and remaining submission items: project description, screenshots, and the entrant’s own YouTube demo. Do not generate the required spoken demo video.

## Work log

- Implementation: Added the MIT license, a README section for the Open Agentic Web demo, and removed a trailing comma from `apps/web/wrangler.jsonc` so the Cloudflare Nitro build can parse it. Deployed a temporary Worker preview at `https://profam.chatter-termite-c47.workers.dev`.
- Review: Self-review checked that the demo uses dummy household data and that unauthenticated household copilot requests redirect to sign-in locally.
- Testing: Local typecheck, lint, unit tests, and the public demo flow passed in a browser after the Cloudflare challenge. Direct `curl` and unattended fetches still receive HTTP 403 `cf-mitigated: challenge`, so cross-origin agent fetches are not reliably public.
- Blocker: A claimed Cloudflare account or another HTTPS host without a bot challenge is required before 030 can close. Remaining submission items are the project description, screenshots, and the entrant’s own YouTube demo.
