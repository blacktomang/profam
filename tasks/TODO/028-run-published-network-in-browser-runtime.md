# 028 — Run the published network in the browser runtime

Priority: high

## Request

After 027, make `/agent-runtime.js` execute the published Profam network in the browser, as required by the [Open Agentic Web MVP runtime behavior](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The current runtime loads the manifest and registers site actions, while the chat turn still runs in `agent-engine.ts`.

The copilot UI at `/copilot` and `/family/$householdId/copilot` should use that runtime. Keep the existing deterministic fallback and optional BYOK settings. Writes remain drafts until a person confirms them. Do not send visitor keys to Profam’s server.

## Acceptance criteria

- [ ] Parse and validate the published network before any model call. Reject a malformed network, a missing or duplicate agent, an invalid front agent, and unsupported executable definitions with a visible error.
- [ ] Run the front agent and at least one internal agent in the browser. Call at least one registered local site action through the runtime, with JSON Schema validation of the arguments.
- [ ] Keep BYOK optional. When a visitor key is set, send it only to the selected router. When no key is set, run the published default path or the documented deterministic fallback without asking Profam’s server for a key.
- [ ] Require runtime-owned confirmation before a write site action runs. Show the destination and arguments, and do not retry a write whose outcome is unknown.
- [ ] Bound composition depth, agent calls, and elapsed time, and show a visible error when a limit is exceeded.
- [ ] Cover the runtime loop, site-action dispatch, confirmation, and failure paths with unit tests. Verify the demo copilot on a narrow mobile viewport.

## Work log

- Implementation and changes to review:
- Review findings or approval:
- Build, automated checks, and UI results:
- Blocker or next action:
