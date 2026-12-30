# 030 — Prepare public hackathon hosting

Priority: normal

## Request

After 027, 028, and 029, make the agentic site publicly reachable for the Open Agentic Web Challenge. The submission needs a public HTTPS URL that serves the conforming JSON, runtime, and copilot interface.

Use dummy household data only. Keep real household records and visitor API keys out of the repository and the public demo. Record any missing hosting credentials as a blocker instead of inventing a public URL.

## Acceptance criteria

- [ ] Add an open-source license file and a short README section that points to `/copilot`, `/agent-manifest.json`, `/agent-runtime.js`, and the BYOK settings.
- [ ] Deploy or otherwise publish an HTTPS preview that serves the copilot UI and the public agent artifacts with CORS for cross-origin GET.
- [ ] From a second origin or a direct browser fetch, confirm that the public manifest, network definition, runtime, and `links.json` load without authentication.
- [ ] Confirm the public demo can complete one read action and one confirmed draft without a visitor key, and that household routes still require membership.
- [ ] Record the public URL, license, and remaining submission items: project description, screenshots, and the entrant’s own YouTube demo. Do not generate the required spoken demo video.

## Work log

- Implementation and changes to review:
- Review findings or approval:
- Build, automated checks, and UI results:
- Blocker or next action:
