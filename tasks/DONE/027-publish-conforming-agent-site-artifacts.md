# 027 — Publish conforming agent-site artifacts

Priority: high

## Request

Make the public Open Agentic Web files on the copilot branch match [MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). This is the first hackathon conformance step after the current `/copilot` demo.

Publish a machine-readable site index and resolved network that another browser runtime can fetch without Profam-specific code. Keep household data, API keys, and write confirmation out of those public files.

Depends on the existing copilot files from `feat/copilot-custom-llm-provider`. Later runtime and peer-loading work is in 028 and 029.

## Acceptance criteria

- [x] Serve `/agent-manifest.json` with at least one network that has `name`, `front_man`, and `hocon`. Keep `front_agent` only if a compatibility alias is still required, and document that choice in the task log.
- [x] Include top-site LLM router metadata and peer policy in the manifest. Publish `/links.json` as the peer-network link map, even when Profam currently links no peers.
- [x] Keep the published network as resolved JSON that preserves the Neuro SAN data model: unique agent names, function descriptions, instructions, and callable agents or tools. Do not put secrets, household records, or visitor keys in the public artifacts.
- [x] Allow unauthenticated GET and CORS for `/agent-manifest.json`, the network definition, `/agent-runtime.js`, and `/links.json` in local development and in the production or preview host.
- [x] Add or update unit checks that fail if the required public fields or files are missing.

## Work log

- Implementation: Added `front_man` to the published network entry and kept `front_agent` as a compatibility alias for the current copilot UI. Published `/links.json` with an empty peer map. Added CORS for the public agent artifacts in Vite development and Nitro production route rules, and extended Cloudflare `_headers`.
- Review: Self-review checked that public files contain no household records or API keys, that `front_man` matches the network front agent, and that CORS is limited to the four public artifacts.
- Testing: `pnpm typecheck`, `pnpm lint`, `pnpm test` (21 tests), `pnpm format:check`, and `pnpm build` passed. Local `http://127.0.0.1:3000` and production `http://127.0.0.1:4173` returned the four artifacts with `Access-Control-Allow-Origin: *`. OPTIONS on the manifest returned 204.
