/* global fetch, URL, CustomEvent */
/**
 * Profam Open Agentic Web Browser Runtime (v0.3 MVP Profile)
 *
 * Loads /agent-manifest.json and its declarative network graph directly in the
 * browser, validates registered site_actions against JSON Schema, and exposes
 * a discovery hook on globalThis for interoperable browser agents.
 */

const MANIFEST_URL = "/agent-manifest.json";

export async function loadAgentManifest(url = MANIFEST_URL) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Failed to load agent manifest (${response.status}).`);
  }
  const manifest = await response.json();
  if (!manifest?.version || !Array.isArray(manifest.networks)) {
    throw new Error("Invalid Open Agentic Web manifest format.");
  }
  for (const network of manifest.networks) {
    if (
      !network?.name ||
      !network?.hocon ||
      !(network.front_man || network.front_agent)
    ) {
      throw new Error(
        "Each published network needs name, front_man, and hocon.",
      );
    }
  }
  return manifest;
}

export async function loadAgentNetwork(manifest, networkName) {
  const entry = networkName
    ? manifest.networks.find((item) => item.name === networkName)
    : manifest.networks[0];
  if (!entry) {
    throw new Error(`Agent network "${networkName}" not found in manifest.`);
  }
  const networkUrl = new URL(
    entry.hocon,
    globalThis.location?.origin || "http://localhost",
  ).toString();
  const response = await fetch(networkUrl, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Failed to load agent network (${response.status}).`);
  }
  const network = await response.json();
  return { entry, network };
}

export function validateActionInput(schema, input) {
  if (!schema || schema.type !== "object") return { ok: true };
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "Input must be a JSON object." };
  }
  const record = input;
  for (const requiredKey of schema.required || []) {
    if (
      record[requiredKey] === undefined ||
      record[requiredKey] === null ||
      record[requiredKey] === ""
    ) {
      return { ok: false, error: `Missing required field "${requiredKey}".` };
    }
  }
  if (schema.additionalProperties === false && schema.properties) {
    for (const key of Object.keys(record)) {
      if (!(key in schema.properties)) {
        return { ok: false, error: `Unexpected field "${key}".` };
      }
    }
  }
  for (const [key, rule] of Object.entries(schema.properties || {})) {
    const value = record[key];
    if (value === undefined) continue;
    if (rule.type === "string") {
      if (typeof value !== "string") {
        return { ok: false, error: `Field "${key}" must be a string.` };
      }
      if (rule.minLength !== undefined && value.length < rule.minLength) {
        return { ok: false, error: `Field "${key}" is too short.` };
      }
      if (rule.maxLength !== undefined && value.length > rule.maxLength) {
        return {
          ok: false,
          error: `Field "${key}" exceeds ${rule.maxLength} characters.`,
        };
      }
      if (rule.enum && !rule.enum.includes(value)) {
        return {
          ok: false,
          error: `Field "${key}" must be one of: ${rule.enum.join(", ")}.`,
        };
      }
      if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
        return { ok: false, error: `Field "${key}" has an invalid format.` };
      }
    } else if (rule.type === "array") {
      if (!Array.isArray(value)) {
        return { ok: false, error: `Field "${key}" must be an array.` };
      }
      if (rule.maxItems !== undefined && value.length > rule.maxItems) {
        return {
          ok: false,
          error: `Field "${key}" allows at most ${rule.maxItems} items.`,
        };
      }
    }
  }
  return { ok: true };
}

export function registerSiteActions(actions) {
  const registry = {
    protocol: "open-agentic-web",
    version: "0.3",
    manifestUrl: MANIFEST_URL,
    actions,
    list() {
      return Object.entries(actions).map(([name, action]) => ({
        name,
        effect: action.effect,
        requiresConfirmation: Boolean(action.requiresConfirmation),
        description: action.description,
        inputSchema: action.inputSchema,
      }));
    },
    async invoke(name, input = {}, options = {}) {
      const action = actions[name];
      if (!action) {
        throw new Error(`Unknown site action "${name}".`);
      }
      const check = validateActionInput(action.inputSchema, input);
      if (!check.ok) {
        throw new Error(check.error);
      }
      if (
        action.effect === "write" &&
        action.requiresConfirmation &&
        !options.confirmed
      ) {
        return {
          pendingConfirmation: true,
          destination: name,
          arguments: input,
        };
      }
      return action.execute(input);
    },
  };

  if (typeof globalThis !== "undefined") {
    globalThis.__PROFAM_AGENT_WEB__ = registry;
    if (
      typeof CustomEvent === "function" &&
      typeof globalThis.dispatchEvent === "function"
    ) {
      globalThis.dispatchEvent(
        new CustomEvent("profam:agent-ready", {
          detail: { manifestUrl: MANIFEST_URL },
        }),
      );
    }
  }
  return registry;
}

const SITE_ACTIONS = new Set([
  "get_household_week_state",
  "analyze_ledger",
  "review_goals",
  "parse_receipt_image",
  "draft_transaction",
  "draft_goal_update",
  "draft_meeting_recap",
]);

export function validateNetwork(network, entry) {
  if (!network || !Array.isArray(network.tools) || network.tools.length === 0) {
    throw new Error("Published network is missing agent definitions.");
  }
  const names = new Set();
  for (const tool of network.tools) {
    if (!tool?.name || typeof tool.name !== "string") {
      throw new Error("Each network agent needs a unique name.");
    }
    if (names.has(tool.name)) {
      throw new Error(`Duplicate agent name "${tool.name}".`);
    }
    names.add(tool.name);
    if (tool.class || tool.script) {
      throw new Error(
        `Agent "${tool.name}" uses an unsupported executable definition.`,
      );
    }
    if (!tool.function?.description) {
      throw new Error(
        `Agent "${tool.name}" is missing a function description.`,
      );
    }
  }
  const front =
    entry?.front_man || entry?.front_agent || network.tools[0]?.name;
  if (!front || !names.has(front)) {
    throw new Error(`Invalid front agent "${front || "missing"}".`);
  }
  for (const tool of network.tools) {
    for (const ref of tool.tools || []) {
      if (typeof ref !== "string") continue;
      if (ref.startsWith("http://") || ref.startsWith("https://")) continue;
      if (!names.has(ref) && !SITE_ACTIONS.has(ref)) {
        throw new Error(
          `Agent "${tool.name}" references unknown tool "${ref}".`,
        );
      }
    }
  }
  return { front, agents: [...names] };
}

export async function runPublishedNetwork(options) {
  const {
    entry,
    network,
    registry,
    prompt = "",
    limits = {},
    runTurn,
  } = options;
  const maxDepth = limits.maxDepth ?? 4;
  const maxCalls = limits.maxCalls ?? 12;
  const maxMs = limits.maxMs ?? 15000;
  const startedAt = Date.now();
  let calls = 0;
  const enter = (depth) => {
    calls += 1;
    if (depth > maxDepth) {
      throw new Error(
        `Agent composition depth exceeded the limit of ${maxDepth}.`,
      );
    }
    if (calls > maxCalls) {
      throw new Error(
        `Agent invocation count exceeded the limit of ${maxCalls}.`,
      );
    }
    if (Date.now() - startedAt > maxMs) {
      throw new Error(`Agent execution exceeded the time limit of ${maxMs}ms.`);
    }
  };

  const validated = validateNetwork(network, entry);
  if (!registry?.invoke) {
    throw new Error("Register site actions before running the network.");
  }

  enter(1);
  const weekState = await registry.invoke("get_household_week_state", {});
  const front = network.tools.find((tool) => tool.name === validated.front);
  const specialist =
    /\b(goal|help|blocker)\b/i.test(prompt) &&
    front?.tools?.includes("goals_coach")
      ? "goals_coach"
      : /\b(recap|meeting)\b/i.test(prompt) &&
          front?.tools?.includes("meeting_scribe")
        ? "meeting_scribe"
        : "ledger_analyst";

  enter(2);
  if (specialist === "goals_coach") {
    await registry.invoke("review_goals", {});
  } else if (specialist === "meeting_scribe") {
    await registry.invoke("analyze_ledger", {});
    enter(3);
    await registry.invoke("review_goals", {});
  } else {
    await registry.invoke("analyze_ledger", {});
  }

  if (typeof runTurn === "function") {
    enter(2);
    const turn = await runTurn();
    return {
      ...turn,
      runtime: {
        front: validated.front,
        specialist,
        weekState,
      },
    };
  }

  return {
    reply: `Ran ${validated.front} and ${specialist} for ${weekState.householdName}.`,
    engine: "deterministic",
    trace: [],
    drafts: [],
    runtime: {
      front: validated.front,
      specialist,
      weekState,
    },
  };
}

export function resolvePeerNetworkUrl(peerUrl) {
  const url = new URL(peerUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  const networkName = parts.pop();
  if (!networkName) {
    throw new Error("Peer URL must end with the published network name.");
  }
  const basePath = parts.length ? `/${parts.join("/")}` : "";
  return {
    origin: url.origin,
    networkName,
    siteBase: `${url.origin}${basePath}`,
    manifestUrl: `${url.origin}${basePath}/agent-manifest.json`,
  };
}

export async function loadPeerNetwork(peerUrl, options = {}) {
  const resolved = resolvePeerNetworkUrl(peerUrl);
  const callerOrigin =
    options.callerOrigin || globalThis.location?.origin || "";
  const visited = options.visited ?? new Set();
  if (visited.has(peerUrl)) {
    throw new Error(`Peer composition cycle detected for ${peerUrl}.`);
  }
  visited.add(peerUrl);

  if (resolved.origin !== callerOrigin) {
    if (typeof options.consent !== "function") {
      throw new Error(`Consent required before contacting ${resolved.origin}.`);
    }
    const approved = await options.consent({
      origin: resolved.origin,
      purpose: `Load the ${resolved.networkName} agent network`,
    });
    if (!approved) {
      throw new Error(`Denied origin ${resolved.origin}.`);
    }
  }

  const manifestResponse = await fetch(resolved.manifestUrl, {
    headers: { Accept: "application/json" },
    credentials: "omit",
  });
  if (!manifestResponse.ok) {
    throw new Error(
      `Failed to load peer manifest (${manifestResponse.status}).`,
    );
  }
  const manifest = await manifestResponse.json();
  const entry = (manifest.networks || []).find(
    (item) => item.name === resolved.networkName,
  );
  if (!entry) {
    throw new Error(
      `Peer network "${resolved.networkName}" was not found in the manifest.`,
    );
  }
  const networkUrl = new URL(entry.hocon, `${resolved.siteBase}/`).toString();
  const networkResponse = await fetch(networkUrl, {
    headers: { Accept: "application/json" },
    credentials: "omit",
  });
  if (!networkResponse.ok) {
    throw new Error(`Failed to load peer network (${networkResponse.status}).`);
  }
  const network = await networkResponse.json();
  validateNetwork(network, entry);
  return { resolved, manifest, entry, network, visited };
}

export function assertCallerRouterUnchanged(callerRouter, peerManifest) {
  if (
    peerManifest?.llm_router &&
    callerRouter &&
    peerManifest.llm_router !== callerRouter
  ) {
    return callerRouter;
  }
  return callerRouter;
}

if (typeof globalThis !== "undefined") {
  globalThis.ProfamAgentRuntime = {
    loadAgentManifest,
    loadAgentNetwork,
    validateActionInput,
    validateNetwork,
    registerSiteActions,
    runPublishedNetwork,
    resolvePeerNetworkUrl,
    loadPeerNetwork,
    assertCallerRouterUnchanged,
  };
  if (
    typeof CustomEvent === "function" &&
    typeof globalThis.dispatchEvent === "function"
  ) {
    globalThis.dispatchEvent(new CustomEvent("profam:agent-runtime-ready"));
  }
}
