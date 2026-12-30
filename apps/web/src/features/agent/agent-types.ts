import { z } from "zod";
import { calendarDate, type jakartaWeek } from "../ledger/jakarta-week";

export const agentId = z.enum([
  "meeting_coordinator",
  "ledger_analyst",
  "goals_coach",
  "meeting_scribe",
]);
export type AgentId = z.infer<typeof agentId>;

export const agentLabels: Record<AgentId, string> = {
  meeting_coordinator: "Coordinator",
  ledger_analyst: "Ledger Analyst",
  goals_coach: "Goals Coach",
  meeting_scribe: "Meeting Scribe",
};

export const llmProvider = z.enum([
  "openrouter",
  "openai",
  "anthropic",
  "gemini",
  "custom",
]);
export type LlmProvider = z.infer<typeof llmProvider>;

export const llmConfigSchema = z.object({
  provider: llmProvider,
  model: z.string().trim().min(1).max(120),
  apiKey: z.string().trim().max(300),
  baseUrl: z
    .string()
    .trim()
    .max(300)
    .refine((value) => value === "" || /^https?:\/\/\S+$/i.test(value), {
      message: "Enter an http(s) URL or leave it empty.",
    })
    .optional(),
});
export type LlmConfig = z.infer<typeof llmConfigSchema>;

export const defaultModels: Record<LlmProvider, string> = {
  openrouter: "google/gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  gemini: "gemini-2.5-flash",
  custom: "",
};

export const providerLabels: Record<LlmProvider, string> = {
  openrouter: "OpenRouter",
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  custom: "Custom (OpenAI-compatible)",
};

export const providerBaseUrls: Record<LlmProvider, string> = {
  openrouter: "https://openrouter.ai/api/v1",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  gemini: "https://generativelanguage.googleapis.com",
  custom: "",
};

export type CopilotLedgerEntry = {
  id: string;
  date: string;
  kind: "income" | "expense";
  amount: string;
  label: string;
  category: string | null;
};

export type CopilotGoal = {
  id: string;
  personKind: "adult" | "child";
  personId: string;
  personName: string;
  canEdit: boolean;
  title: string;
  nextStep: string;
  status: "planned" | "in_progress" | "done";
  outcome: string;
  lesson: string;
  obstacle: string;
  helpNeeded: string;
};

export type CopilotAdult = {
  id: string;
  name: string;
};

export type CopilotAction = {
  id: string;
  week: string;
  description: string;
  assigneeId: string;
  assigneeName: string;
  done: boolean;
};

export type HouseholdSnapshot = {
  mode: "demo" | "household";
  householdId: string | null;
  householdName: string;
  today: string;
  week: ReturnType<typeof jakartaWeek>;
  totals: {
    income: string;
    expenses: string;
    net: string;
  };
  entries: CopilotLedgerEntry[];
  goals: CopilotGoal[];
  adults: CopilotAdult[];
  editablePeople: { kind: "adult" | "child"; id: string; name: string }[];
  recap: {
    summary: string;
    income: string;
    expenses: string;
    net: string;
  } | null;
  openActions: CopilotAction[];
  upcomingMeeting: string | null;
};

export const transactionDraftSchema = z.object({
  type: z.literal("transaction"),
  id: z.string(),
  kind: z.enum(["income", "expense"]),
  amount: z.string().regex(/^[1-9][0-9]{0,15}$/),
  label: z.string().trim().min(1).max(100),
  category: z.string().trim().max(60),
  date: calendarDate,
  source: z.enum(["chat", "ocr"]).optional(),
});

export const goalDraftSchema = z.object({
  type: z.literal("goal"),
  id: z.string(),
  personKind: z.enum(["adult", "child"]),
  personId: z.string(),
  personName: z.string(),
  title: z.string().trim().min(1).max(100),
  status: z.enum(["planned", "in_progress", "done"]),
  nextStep: z.string().trim().max(250),
  outcome: z.string().trim().max(250),
  lesson: z.string().trim().max(250),
  obstacle: z.string().trim().max(250),
  helpNeeded: z.string().trim().max(250),
});

export const recapDraftSchema = z.object({
  type: z.literal("recap"),
  id: z.string(),
  summary: z.string().trim().min(1).max(800),
  income: z.string().regex(/^\d+$/),
  expenses: z.string().regex(/^\d+$/),
  actions: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(180),
        adultId: z.string(),
        adultName: z.string(),
      }),
    )
    .max(3),
});

export type TransactionDraft = z.infer<typeof transactionDraftSchema>;
export type GoalDraft = z.infer<typeof goalDraftSchema>;
export type RecapDraft = z.infer<typeof recapDraftSchema>;
export type AgentDraft = TransactionDraft | GoalDraft | RecapDraft;

export type AgentTraceStep = {
  id: string;
  agent: AgentId;
  action: string;
  effect: "read" | "write" | "route";
  summary: string;
  durationMs: number;
};

export type ImageAttachment = {
  name: string;
  mimeType: string;
  dataUrl: string;
  mode: "auto" | "receipt" | "note";
  rawText?: string;
};

export type CopilotMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  engine: "byok" | "deterministic";
  trace: AgentTraceStep[];
  drafts: AgentDraft[];
  imagePreview?: { name: string; dataUrl: string; mode: string };
  ocrText?: string;
};

export type SiteActionDescriptor = {
  name: string;
  effect: "read" | "write";
  requiresConfirmation?: boolean;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
};

export type AgentManifest = {
  version: string;
  name: string;
  description: string;
  networks: {
    name: string;
    front_man: string;
    front_agent?: string;
    hocon: string;
    description: string;
  }[];
  runtime: string;
  llm_router: {
    publisher_funded: boolean;
    supported_providers: string[];
    fallback_mode: string;
  };
  capabilities: {
    timezone: string;
    week_boundary: string;
    currency: string;
    modalities: string[];
    confirmation_required_for: string[];
  };
  site_actions: {
    name: string;
    effect: "read" | "write";
    requires_confirmation?: boolean;
    description: string;
  }[];
};
