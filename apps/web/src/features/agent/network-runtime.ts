import type { AgentManifest } from "./agent-types";

export type NetworkTool = {
  name?: string;
  class?: string;
  script?: string;
  function?: { description?: string };
  instructions?: string;
  tools?: unknown[];
};

export type PublishedNetwork = {
  metadata?: { name?: string; description?: string };
  tools?: NetworkTool[];
};

export type RuntimeLimits = {
  maxDepth: number;
  maxCalls: number;
  maxMs: number;
};

export const defaultRuntimeLimits: RuntimeLimits = {
  maxDepth: 4,
  maxCalls: 12,
  maxMs: 15_000,
};

export function frontAgentName(
  entry: AgentManifest["networks"][number] | undefined,
) {
  return entry?.front_man || entry?.front_agent || "";
}

export function validateNetwork(
  network: PublishedNetwork,
  entry?: AgentManifest["networks"][number],
) {
  if (!network || !Array.isArray(network.tools) || network.tools.length === 0) {
    throw new Error("Published network is missing agent definitions.");
  }

  const names = new Set<string>();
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

  const front = frontAgentName(entry) || network.tools[0]?.name || "";
  if (!front || !names.has(front)) {
    throw new Error(`Invalid front agent "${front || "missing"}".`);
  }

  for (const tool of network.tools) {
    for (const ref of tool.tools ?? []) {
      if (typeof ref !== "string") continue;
      if (ref.startsWith("http://") || ref.startsWith("https://")) continue;
      if (!names.has(ref) && !isSiteActionName(ref)) {
        throw new Error(
          `Agent "${tool.name}" references unknown tool "${ref}".`,
        );
      }
    }
  }

  return { front, agents: [...names] };
}

function isSiteActionName(name: string) {
  return [
    "get_household_week_state",
    "analyze_ledger",
    "review_goals",
    "parse_receipt_image",
    "draft_transaction",
    "draft_goal_update",
    "draft_meeting_recap",
  ].includes(name);
}

export function createExecutionBudget(
  limits: RuntimeLimits = defaultRuntimeLimits,
) {
  const startedAt = Date.now();
  let calls = 0;
  return {
    enter(depth: number) {
      calls += 1;
      if (depth > limits.maxDepth) {
        throw new Error(
          `Agent composition depth exceeded the limit of ${limits.maxDepth}.`,
        );
      }
      if (calls > limits.maxCalls) {
        throw new Error(
          `Agent invocation count exceeded the limit of ${limits.maxCalls}.`,
        );
      }
      if (Date.now() - startedAt > limits.maxMs) {
        throw new Error(
          `Agent execution exceeded the time limit of ${limits.maxMs}ms.`,
        );
      }
    },
  };
}
