import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { dayjs } from "../../dates";
import { runCopilotTurn } from "./agent-engine";
import { createDemoHouseholdSnapshot } from "./demo-household";
import { createSiteActions } from "./site-actions";

describe("Open Agentic Web manifest & site actions", () => {
  it("matches public agent-manifest.json and network graph definitions", () => {
    const manifestPath = resolve(
      process.cwd(),
      "public",
      "agent-manifest.json",
    );
    const networkPath = resolve(
      process.cwd(),
      "public",
      "profam_meeting_copilot.network.json",
    );
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      version: string;
      networks: { name: string; front_agent: string; hocon: string }[];
      site_actions: { name: string; effect: string }[];
    };
    const network = JSON.parse(readFileSync(networkPath, "utf8")) as {
      tools: { name: string }[];
    };

    expect(manifest.version).toBe("0.3");
    expect(manifest.networks[0]?.front_agent).toBe("meeting_coordinator");
    expect(network.tools.map((t) => t.name)).toContain("meeting_coordinator");
    expect(network.tools.map((t) => t.name)).toContain("ledger_analyst");
    expect(network.tools.map((t) => t.name)).toContain("goals_coach");
    expect(network.tools.map((t) => t.name)).toContain("meeting_scribe");

    const runtimeActions = createSiteActions(
      () => createDemoHouseholdSnapshot(),
      () => {},
    );
    for (const action of manifest.site_actions) {
      expect(runtimeActions[action.name]).toBeDefined();
      expect(runtimeActions[action.name]?.effect).toBe(action.effect);
    }
  });
});

describe("runCopilotTurn (deterministic mode)", () => {
  const fixedNow = dayjs.utc("2026-12-20T05:00:00.000Z"); // Sunday 12:00 WIB

  it("drafts a positive whole-IDR transaction from natural language", async () => {
    const snapshot = createDemoHouseholdSnapshot(fixedNow);
    const result = await runCopilotTurn({
      prompt: "Spent 85k on groceries today",
      snapshot,
      llmConfig: null,
    });

    expect(result.engine).toBe("deterministic");
    expect(result.drafts).toHaveLength(1);
    expect(result.drafts[0]).toMatchObject({
      type: "transaction",
      kind: "expense",
      amount: "85000",
      category: "Groceries",
      date: snapshot.today,
    });
    expect(result.trace.some((step) => step.agent === "ledger_analyst")).toBe(
      true,
    );
  });

  it("runs all specialists and produces a 3-prompt meeting recap draft", async () => {
    const snapshot = createDemoHouseholdSnapshot(fixedNow);
    const result = await runCopilotTurn({
      prompt: "Draft our 15-min meeting recap",
      snapshot,
      llmConfig: null,
    });

    expect(result.drafts).toHaveLength(1);
    const recap = result.drafts[0];
    expect(recap?.type).toBe("recap");
    if (recap?.type === "recap") {
      expect(recap.summary).toContain("1)");
      expect(recap.summary).toContain("2)");
      expect(recap.summary).toContain("3)");
      expect(recap.actions.length).toBeGreaterThanOrEqual(1);
      expect(recap.actions.length).toBeLessThanOrEqual(3);
      expect(recap.income).toBe(snapshot.totals.income);
      expect(recap.expenses).toBe(snapshot.totals.expenses);
    }
    expect(result.trace.map((s) => s.agent)).toContain("ledger_analyst");
    expect(result.trace.map((s) => s.agent)).toContain("goals_coach");
    expect(result.trace.map((s) => s.agent)).toContain("meeting_scribe");
  });

  it("summarizes weekly goals and help requests", async () => {
    const snapshot = createDemoHouseholdSnapshot(fixedNow);
    const result = await runCopilotTurn({
      prompt: "Who needs help with their goal?",
      snapshot,
      llmConfig: null,
    });

    expect(result.reply).toContain("Nadia");
    expect(result.reply).toContain("Bima");
    expect(result.reply).toContain("Raka");
    expect(result.trace.some((step) => step.agent === "goals_coach")).toBe(
      true,
    );
  });

  it("extracts transaction drafts from attached sample receipt OCR text", async () => {
    const snapshot = createDemoHouseholdSnapshot(fixedNow);
    const result = await runCopilotTurn({
      prompt: "Read this receipt",
      snapshot,
      llmConfig: null,
      image: {
        name: "sample-receipt.png",
        mimeType: "image/png",
        dataUrl: "data:image/png;base64,iVBORw0KGgo=",
        mode: "receipt",
        rawText:
          "PASAR SEGAR\nSayur Rp 45.000\nTOTAL Rp 120.000\nTUNAI Rp 150.000",
      },
    });

    expect(result.drafts).toHaveLength(1);
    expect(result.drafts[0]).toMatchObject({
      type: "transaction",
      kind: "expense",
      amount: "120000",
      label: "PASAR SEGAR",
      source: "ocr",
    });
    expect(result.ocrText).toContain("TOTAL Rp 120.000");
  });
});
