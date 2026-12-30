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
    async invoke(name, input = {}) {
      const action = actions[name];
      if (!action) {
        throw new Error(`Unknown site action "${name}".`);
      }
      const check = validateActionInput(action.inputSchema, input);
      if (!check.ok) {
        throw new Error(check.error);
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

if (typeof globalThis !== "undefined") {
  globalThis.ProfamAgentRuntime = {
    loadAgentManifest,
    loadAgentNetwork,
    validateActionInput,
    registerSiteActions,
  };
  if (
    typeof CustomEvent === "function" &&
    typeof globalThis.dispatchEvent === "function"
  ) {
    globalThis.dispatchEvent(new CustomEvent("profam:agent-runtime-ready"));
  }
}
