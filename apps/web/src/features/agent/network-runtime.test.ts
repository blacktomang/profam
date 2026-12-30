import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { createDemoHouseholdSnapshot } from "./demo-household";
import { createExecutionBudget, validateNetwork } from "./network-runtime";
import { createSiteActions } from "./site-actions";

const network = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "public", "profam_meeting_copilot.network.json"),
    "utf8",
  ),
) as {
  tools: { name: string; function: { description: string }; tools: string[] }[];
};

describe("published network runtime", () => {
  it("validates the published Profam network and front agent", () => {
    const result = validateNetwork(network, {
      name: "profam_meeting_copilot",
      front_man: "meeting_coordinator",
      hocon: "profam_meeting_copilot.network.json",
      description: "Weekly meeting copilot",
    });
    expect(result.front).toBe("meeting_coordinator");
    expect(result.agents).toContain("ledger_analyst");
  });

  it("rejects a missing front agent and duplicate names", () => {
    expect(() =>
      validateNetwork(network, {
        name: "profam_meeting_copilot",
        front_man: "missing_agent",
        hocon: "profam_meeting_copilot.network.json",
        description: "Weekly meeting copilot",
      }),
    ).toThrow(/Invalid front agent/);
    expect(() =>
      validateNetwork({
        tools: [
          {
            name: "meeting_coordinator",
            function: { description: "Front" },
            tools: ["meeting_coordinator"],
          },
          {
            name: "meeting_coordinator",
            function: { description: "Duplicate" },
            tools: ["meeting_coordinator"],
          },
        ],
      }),
    ).toThrow(/Duplicate agent name/);
  });

  it("stops when the invocation budget is exceeded", () => {
    const budget = createExecutionBudget({
      maxDepth: 2,
      maxCalls: 1,
      maxMs: 15_000,
    });
    budget.enter(1);
    expect(() => budget.enter(1)).toThrow(/invocation count/);
  });
});

describe("public agent-runtime.js", () => {
  it("runs the published network through registered site actions", async () => {
    const runtime = (await import(
      pathToFileURL(resolve(process.cwd(), "public", "agent-runtime.js")).href
    )) as {
      validateNetwork: typeof validateNetwork;
      registerSiteActions: (actions: ReturnType<typeof createSiteActions>) => {
        invoke: (
          name: string,
          input?: Record<string, unknown>,
          options?: { confirmed?: boolean },
        ) => Promise<unknown>;
      };
      runPublishedNetwork: (options: Record<string, unknown>) => Promise<{
        reply: string;
        runtime: { front: string; specialist: string };
      }>;
    };

    const snapshot = createDemoHouseholdSnapshot();
    const registry = runtime.registerSiteActions(
      createSiteActions(
        () => snapshot,
        () => {},
      ),
    );
    const result = await runtime.runPublishedNetwork({
      entry: {
        name: "profam_meeting_copilot",
        front_man: "meeting_coordinator",
        hocon: "profam_meeting_copilot.network.json",
      },
      network,
      registry,
      prompt: "Summarize this week's money",
    });

    expect(result.runtime.front).toBe("meeting_coordinator");
    expect(result.runtime.specialist).toBe("ledger_analyst");
    expect(result.reply).toContain(snapshot.householdName);

    const pending = await registry.invoke("draft_transaction", {
      kind: "expense",
      amount: "25000",
      label: "Groceries",
      date: snapshot.today,
    });
    expect(pending).toMatchObject({
      pendingConfirmation: true,
      destination: "draft_transaction",
    });
  });
});
