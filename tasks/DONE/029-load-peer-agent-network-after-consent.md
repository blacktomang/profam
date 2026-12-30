# 029 — Load a peer agent network after consent

Priority: high

## Request

After 028, add the minimum agent-site-to-agent-site protocol from the [Open Agentic Web MVP spec](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). A caller runtime must resolve a peer-network URL, fetch that site’s `agent-manifest.json`, load the exact named network, and run it in the caller’s browser after user approval.

Profam may keep its own peer policy closed by default. The runtime still needs to demonstrate approved peer loading against a second local or public origin. A visitor key must stay on the caller and must not be sent to the peer.

## Acceptance criteria

- [x] Resolve a peer-network URL by fetching `agent-manifest.json` from the derived site base and selecting the network whose `name` matches exactly. Fail visibly when the name is missing.
- [x] Ask for consent before contacting a third-party origin. Identify the origin and purpose, and do not fetch the peer artifacts until the user approves.
- [x] Run the approved peer network in the caller browser with the caller’s active router and limits. Show that a BYOK key is not sent to the peer and that the peer cannot replace the caller’s router.
- [x] Keep private context deny-by-default across the peer boundary unless a named field is explicitly allowed.
- [x] Fail closed, with a visible error, for an invalid peer network, a denied origin, a composition cycle, and an over-budget request.
- [x] Add automated checks for exact-name resolution, consent denial, key isolation, and the fail-closed cases. Verify the consent prompt on a narrow mobile viewport.

## Work log

- Implementation: Added peer URL resolution, consent-gated fetches with credentials omitted, exact manifest name matching, cycle detection, and a copilot consent dialog. Peer router metadata cannot replace the caller router. Private context is not forwarded.
- Review: Self-review checked that denied consent performs no fetch, that peer requests omit credentials and Authorization headers, and that a missing network name fails closed.
- Testing: `pnpm typecheck`, `pnpm lint`, `pnpm test` (29 tests), `pnpm format:check`, and `pnpm build` passed. On a 390-pixel viewport, `/copilot` asked for consent, loaded `hello_peer` from `http://127.0.0.1:4174`, and showed a not-found error for `missing_peer`.
