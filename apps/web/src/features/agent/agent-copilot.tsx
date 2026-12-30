import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  CheckCircleIcon,
  CodeIcon,
  GearIcon,
  PaperPlaneTiltIcon,
  ReceiptIcon,
  SparkleIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { featureStylePrecedence } from "../../feature-styles";
import { saveGoal } from "../goals/goal-functions";
import { formatWeek } from "../ledger/jakarta-week";
import { saveLedger } from "../ledger/ledger-functions";
import { formatRupiah, summarizeMoney } from "../ledger/rupiah";
import { saveMeeting } from "../meeting/meeting-functions";
import copilotCss from "./agent-copilot.css?url&no-inline";
import { runCopilotTurn } from "./agent-engine";
import {
  agentLabels,
  defaultModels,
  providerBaseUrls,
  providerLabels,
  type AgentDraft,
  type AgentManifest,
  type CopilotMessage,
  type HouseholdSnapshot,
  type ImageAttachment,
  type LlmConfig,
  type LlmProvider,
  type RecapDraft,
  type TransactionDraft,
} from "./agent-types";
import {
  buildSampleImageDataUrl,
  sampleNoteText,
  sampleReceiptText,
} from "./demo-household";
import {
  fetchProviderModels,
  loadSavedLlmConfig,
  saveLlmConfig,
} from "./llm-client";
import { createSiteActions } from "./site-actions";

type Props = {
  initialSnapshot: HouseholdSnapshot;
};

const quickPrompts = [
  "Draft our 15-min meeting recap",
  "Summarize this week's money",
  "Who needs help with their goal?",
  "Spent 85k on groceries today",
];

function renderSimpleText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AgentCopilot({ initialSnapshot }: Props) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<HouseholdSnapshot>(initialSnapshot);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const byokDetailsRef = useRef<HTMLDetailsElement>(null);
  const apiKeyInputRef = useRef<HTMLInputElement>(null);

  const [manifest, setManifest] = useState<AgentManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [peerUrl, setPeerUrl] = useState("");
  const [peerNotice, setPeerNotice] = useState<string | null>(null);
  const [peerConsent, setPeerConsent] = useState<{
    origin: string;
    purpose: string;
    resolve: (approved: boolean) => void;
  } | null>(null);

  const [llmConfig, setLlmConfig] = useState<LlmConfig>({
    provider: "openrouter",
    model: defaultModels.openrouter,
    apiKey: "",
    baseUrl: "",
  });
  const [byokReady, setByokReady] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [modelsNotice, setModelsNotice] = useState<string | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  const [messages, setMessages] = useState<CopilotMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      createdAt: "Ready",
      engine: "deterministic",
      trace: [],
      drafts: [],
      content:
        initialSnapshot.mode === "demo"
          ? `Welcome to the **Profam Open Agentic Web Copilot** (Demo Household). Ask about this week's IDR cash flow, review goals, upload a receipt or meeting-note image, or draft a 15-minute meeting recap. No sign-in or API key required — and you can connect your own LLM key anytime.`
          : `Ready to help **${initialSnapshot.householdName}** prepare for this week's meeting (${formatWeek(initialSnapshot.week)}). Every suggested write stays as a draft until you confirm it.`,
    },
  ]);

  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [imageMode, setImageMode] = useState<"auto" | "receipt" | "note">(
    "auto",
  );
  const [statusNotice, setStatusNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmedDraftIds, setConfirmedDraftIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [dismissedDraftIds, setDismissedDraftIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [savingDraftId, setSavingDraftId] = useState<string | null>(null);

  // Sync server loader updates when navigating weeks or refreshing after real saves.
  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  // Load saved BYOK config from browser localStorage only.
  useEffect(() => {
    const saved = loadSavedLlmConfig();
    if (saved) {
      setLlmConfig(saved);
      setByokReady(true);
    }
  }, []);

  // Load the public Open Agentic Web manifest & register live browser site actions.
  useEffect(() => {
    let active = true;
    const actions = createSiteActions(
      () => snapshotRef.current,
      (draft) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `ext-${Date.now().toString(36)}`,
            role: "assistant",
            createdAt: "External agent",
            engine: "deterministic",
            trace: [
              {
                id: `ext-trace-${Date.now()}`,
                agent: "meeting_coordinator",
                action: `draft_${draft.type}`,
                effect: "write",
                summary:
                  "External browser agent queued a draft for confirmation",
                durationMs: 1,
              },
            ],
            drafts: [draft],
            content:
              "An external Open Agentic Web action queued a draft for your review below.",
          },
        ]);
      },
    );

    type AgentRuntimeApi = {
      loadAgentManifest: () => Promise<AgentManifest>;
      loadAgentNetwork: (manifest: AgentManifest) => Promise<{
        entry: AgentManifest["networks"][number];
        network: unknown;
      }>;
      validateNetwork: (
        network: unknown,
        entry: AgentManifest["networks"][number],
      ) => unknown;
      registerSiteActions: (map: typeof actions) => {
        invoke: (
          name: string,
          input?: Record<string, unknown>,
          options?: { confirmed?: boolean },
        ) => Promise<unknown>;
      };
      runPublishedNetwork: (
        options: Record<string, unknown>,
      ) => Promise<unknown>;
    };
    type GlobalWithAgentRuntime = typeof globalThis & {
      ProfamAgentRuntime?: AgentRuntimeApi;
    };

    const connectRuntime = async (runtime: AgentRuntimeApi) => {
      try {
        const loaded = await runtime.loadAgentManifest();
        const published = await runtime.loadAgentNetwork(loaded);
        runtime.validateNetwork(published.network, published.entry);
        runtime.registerSiteActions(actions);
        if (active) {
          setManifest(loaded);
          setManifestError(null);
        }
      } catch (err) {
        if (active) {
          setManifestError(
            err instanceof Error
              ? err.message
              : "Couldn't load /agent-manifest.json.",
          );
        }
      }
    };

    const handleRuntimeReady = () => {
      const ready = (globalThis as GlobalWithAgentRuntime).ProfamAgentRuntime;
      if (ready) void connectRuntime(ready);
    };

    const existing = (globalThis as GlobalWithAgentRuntime).ProfamAgentRuntime;
    if (existing) {
      void connectRuntime(existing);
    } else {
      globalThis.addEventListener(
        "profam:agent-runtime-ready",
        handleRuntimeReady,
        { once: true },
      );
    }

    return () => {
      active = false;
      globalThis.removeEventListener(
        "profam:agent-runtime-ready",
        handleRuntimeReady,
      );
    };
  }, []);

  const weekLabel = useMemo(() => formatWeek(snapshot.week), [snapshot.week]);

  async function handleSend(
    textOverride?: string,
    imageOverride?: ImageAttachment,
  ) {
    const text = (textOverride ?? prompt).trim();
    const img = imageOverride ?? attachment;
    if (!text && !img) return;
    if (busy) return;

    setStatusNotice(null);
    setBusy(true);

    const userMessage: CopilotMessage = {
      id: `user-${Date.now().toString(36)}`,
      role: "user",
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      engine: byokReady ? "byok" : "deterministic",
      trace: [],
      drafts: [],
      content:
        text ||
        (img
          ? `Read this ${img.mode === "auto" ? "image" : img.mode} and draft structured items.`
          : ""),
      imagePreview: img
        ? { name: img.name, dataUrl: img.dataUrl, mode: img.mode }
        : undefined,
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textOverride) setPrompt("");
    if (!imageOverride) setAttachment(null);

    try {
      const runtime = (
        globalThis as typeof globalThis & {
          ProfamAgentRuntime?: {
            loadAgentManifest: () => Promise<AgentManifest>;
            loadAgentNetwork: (manifest: AgentManifest) => Promise<{
              entry: AgentManifest["networks"][number];
              network: unknown;
            }>;
            registerSiteActions: (
              map: ReturnType<typeof createSiteActions>,
            ) => {
              invoke: (
                name: string,
                input?: Record<string, unknown>,
              ) => Promise<unknown>;
            };
            runPublishedNetwork: (
              options: Record<string, unknown>,
            ) => Promise<Awaited<ReturnType<typeof runCopilotTurn>>>;
          };
        }
      ).ProfamAgentRuntime;
      if (!runtime) {
        throw new Error("The browser agent runtime is not ready.");
      }
      const loaded = manifest ?? (await runtime.loadAgentManifest());
      const published = await runtime.loadAgentNetwork(loaded);
      const registry = runtime.registerSiteActions(
        createSiteActions(
          () => snapshotRef.current,
          () => {},
        ),
      );
      const result = await runtime.runPublishedNetwork({
        entry: published.entry,
        network: published.network,
        registry,
        prompt: text,
        runTurn: () =>
          runCopilotTurn({
            prompt: text,
            snapshot: snapshotRef.current,
            llmConfig: byokReady ? llmConfig : null,
            image: img ?? undefined,
          }),
      });

      const assistantMessage: CopilotMessage = {
        id: `asst-${Date.now().toString(36)}`,
        role: "assistant",
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        engine: result.engine,
        trace: result.trace,
        drafts: result.drafts,
        content: result.reply,
        ocrText: result.ocrText,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      setStatusNotice({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Something went wrong while running the agent network.",
      });
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void handleSend();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatusNotice({
        kind: "error",
        text: "Please upload an image file (PNG, JPEG, or WebP).",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachment({
          name: file.name,
          mimeType: file.type,
          dataUrl: reader.result,
          mode: imageMode,
        });
        setStatusNotice(null);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function handleSampleImage(kind: "receipt" | "note") {
    const text =
      kind === "receipt"
        ? sampleReceiptText.replace("{TODAY}", snapshot.today)
        : sampleNoteText;
    const title =
      kind === "receipt"
        ? "Sample Grocery Receipt (Demo)"
        : "Sample Meeting Notes (Demo)";
    const dataUrl = buildSampleImageDataUrl(text, title);
    const sampleAttachment: ImageAttachment = {
      name: kind === "receipt" ? "sample-receipt.png" : "sample-notes.png",
      mimeType: "image/png",
      dataUrl,
      mode: kind,
      rawText: text,
    };
    void handleSend(
      kind === "receipt"
        ? "Read this sample grocery receipt and extract the IDR transaction."
        : "Read these sample meeting notes and extract transactions and follow-ups.",
      sampleAttachment,
    );
  }

  async function loadModelsFor(config: LlmConfig) {
    if (!config.apiKey.trim()) return;
    setLoadingModels(true);
    setModelsNotice(null);
    try {
      const models = await fetchProviderModels(config);
      setAvailableModels(models);
      if (models.length === 0) {
        setModelsNotice(
          "Provider returned no models. Enter a model name manually.",
        );
      } else {
        setModelsNotice(`Loaded ${models.length} models from the provider.`);
        if (!config.model.trim() && models[0]) {
          setLlmConfig((prev) =>
            prev.provider === config.provider
              ? { ...prev, model: models[0] }
              : prev,
          );
        }
      }
    } catch (error) {
      setAvailableModels([]);
      setModelsNotice(
        error instanceof Error ? error.message : "Couldn't load models.",
      );
    } finally {
      setLoadingModels(false);
    }
  }

  async function loadPeer() {
    const runtime = (
      globalThis as typeof globalThis & {
        ProfamAgentRuntime?: {
          loadPeerNetwork: (
            url: string,
            options: {
              consent: (request: {
                origin: string;
                purpose: string;
              }) => Promise<boolean>;
            },
          ) => Promise<{
            resolved: { origin: string; networkName: string };
            entry: { front_man?: string; front_agent?: string };
          }>;
        };
      }
    ).ProfamAgentRuntime;
    if (!runtime) {
      setPeerNotice("The browser agent runtime is not ready.");
      return;
    }
    setPeerNotice(null);
    try {
      const loaded = await runtime.loadPeerNetwork(peerUrl.trim(), {
        consent: ({ origin, purpose }) =>
          new Promise((resolve) => {
            setPeerConsent({ origin, purpose, resolve });
          }),
      });
      setPeerNotice(
        `Loaded ${loaded.resolved.networkName} from ${loaded.resolved.origin} with front agent ${loaded.entry.front_man || loaded.entry.front_agent}.`,
      );
    } catch (error) {
      setPeerNotice(
        error instanceof Error
          ? error.message
          : "Couldn't load the peer network.",
      );
    }
  }

  function handleSaveByok(event: FormEvent) {
    event.preventDefault();
    const apiKey = llmConfig.apiKey.trim();
    const model = llmConfig.model.trim();
    const baseUrl = llmConfig.baseUrl?.trim() ?? "";
    if (!apiKey) {
      saveLlmConfig(null);
      setByokReady(false);
      setAvailableModels([]);
      setModelsNotice(null);
      setStatusNotice({
        kind: "success",
        text: "Cleared API key. Copilot is running in deterministic local mode.",
      });
      return;
    }
    if (llmConfig.provider === "custom" && !baseUrl) {
      setStatusNotice({
        kind: "error",
        text: "Enter a base URL for the custom OpenAI-compatible provider.",
      });
      return;
    }
    if (baseUrl && !/^https?:\/\/\S+$/i.test(baseUrl)) {
      setStatusNotice({
        kind: "error",
        text: "Base URL must start with http:// or https://.",
      });
      return;
    }
    if (!model) {
      setStatusNotice({
        kind: "error",
        text: "Enter a model name or load models from your provider first.",
      });
      return;
    }
    const normalized: LlmConfig = {
      provider: llmConfig.provider,
      model,
      apiKey,
      baseUrl: baseUrl || undefined,
    };
    saveLlmConfig(normalized);
    setLlmConfig(normalized);
    setByokReady(true);
    setStatusNotice({
      kind: "success",
      text: `Connected ${providerLabels[normalized.provider]} (${normalized.model}) in your browser only.`,
    });
    void loadModelsFor(normalized);
  }

  function handleClearByok() {
    const reset: LlmConfig = {
      provider: llmConfig.provider,
      model: defaultModels[llmConfig.provider],
      apiKey: "",
      baseUrl: "",
    };
    setLlmConfig(reset);
    setByokReady(false);
    setAvailableModels([]);
    setModelsNotice(null);
    saveLlmConfig(null);
    setStatusNotice({
      kind: "success",
      text: "API key removed from this browser.",
    });
  }

  async function confirmTransactionDraft(draft: TransactionDraft) {
    setSavingDraftId(draft.id);
    setStatusNotice(null);
    try {
      if (snapshot.mode === "demo") {
        setSnapshot((prev) => {
          const nextEntries = [
            {
              id: `demo-tx-${Date.now().toString(36)}`,
              date: draft.date,
              kind: draft.kind,
              amount: draft.amount,
              label: draft.label,
              category: draft.category || null,
            },
            ...prev.entries,
          ];
          return {
            ...prev,
            entries: nextEntries,
            totals: summarizeMoney(nextEntries),
          };
        });
        setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
        setStatusNotice({
          kind: "success",
          text: `Saved to Demo Household: ${draft.label} (${formatRupiah(draft.amount)}).`,
        });
        return;
      }

      if (!snapshot.householdId) return;
      const result = await saveLedger({
        data: {
          operation: "add",
          householdId: snapshot.householdId,
          requestId: crypto.randomUUID(),
          kind: draft.kind,
          amount: draft.amount,
          label: draft.label,
          category: draft.category,
          date: draft.date,
        },
      });
      if (result.success) {
        setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
        setStatusNotice({ kind: "success", text: result.message });
        await router.invalidate();
      } else {
        setStatusNotice({ kind: "error", text: result.message });
      }
    } finally {
      setSavingDraftId(null);
    }
  }

  async function confirmRecapDraft(draft: RecapDraft) {
    setSavingDraftId(draft.id);
    setStatusNotice(null);
    try {
      if (snapshot.mode === "demo") {
        setSnapshot((prev) => ({
          ...prev,
          recap: {
            summary: draft.summary,
            income: draft.income,
            expenses: draft.expenses,
            net: String(BigInt(draft.income) - BigInt(draft.expenses)),
          },
          openActions: [
            ...draft.actions.map((action, idx) => ({
              id: `demo-act-${Date.now().toString(36)}-${idx}`,
              week: prev.week.monday,
              description: action.description,
              assigneeId: action.adultId,
              assigneeName: action.adultName,
              done: false,
            })),
            ...prev.openActions,
          ],
        }));
        setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
        setStatusNotice({
          kind: "success",
          text: `Meeting recap saved to Demo Household with ${draft.actions.length} follow-up action(s).`,
        });
        return;
      }

      if (!snapshot.householdId) return;
      const result = await saveMeeting({
        data: {
          operation: "recap",
          householdId: snapshot.householdId,
          week: snapshot.week.monday,
          summary: draft.summary,
          income: draft.income,
          expenses: draft.expenses,
          actions: draft.actions.map((a) => ({
            description: a.description,
            adult: a.adultId,
          })),
        },
      });
      if (result.success) {
        setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
        setStatusNotice({ kind: "success", text: result.message });
        await router.invalidate();
      } else {
        setStatusNotice({ kind: "error", text: result.message });
      }
    } finally {
      setSavingDraftId(null);
    }
  }

  async function confirmDraft(draft: AgentDraft) {
    if (draft.type === "transaction") {
      await confirmTransactionDraft(draft);
    } else if (draft.type === "recap") {
      await confirmRecapDraft(draft);
    } else if (draft.type === "goal") {
      setSavingDraftId(draft.id);
      try {
        if (snapshot.mode === "demo") {
          setSnapshot((prev) => ({
            ...prev,
            goals: prev.goals.map((g) =>
              g.personId === draft.personId
                ? {
                    ...g,
                    title: draft.title,
                    status: draft.status,
                    nextStep: draft.nextStep,
                    outcome: draft.outcome,
                    lesson: draft.lesson,
                    obstacle: draft.obstacle,
                    helpNeeded: draft.helpNeeded,
                  }
                : g,
            ),
          }));
          setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
          setStatusNotice({
            kind: "success",
            text: `Updated ${draft.personName}'s goal in Demo Household.`,
          });
        } else if (snapshot.householdId) {
          const result = await saveGoal({
            data: {
              operation: "save",
              householdId: snapshot.householdId,
              week: snapshot.week.monday,
              person: { kind: draft.personKind, id: draft.personId },
              title: draft.title,
              next_step: draft.nextStep,
              status: draft.status,
              outcome: draft.outcome,
              lesson: draft.lesson,
              obstacle: draft.obstacle,
              help_needed: draft.helpNeeded,
            },
          });
          if (result.success) {
            setConfirmedDraftIds((prev) => new Set(prev).add(draft.id));
            setStatusNotice({ kind: "success", text: result.message });
            await router.invalidate();
          } else {
            setStatusNotice({ kind: "error", text: result.message });
          }
        }
      } finally {
        setSavingDraftId(null);
      }
    }
  }

  return (
    <>
      <link
        rel="stylesheet"
        href={copilotCss}
        precedence={featureStylePrecedence}
      />
      <div className="copilot-page">
        <header className="copilot-header">
          <div className="copilot-title-row">
            <div>
              <h1>Weekly meeting copilot</h1>
              <p className="context">
                {snapshot.householdName} · {weekLabel} (Asia/Jakarta)
              </p>
            </div>
            <div className="copilot-badges">
              <span className="copilot-pill copilot-pill--accent">
                <SparkleIcon size={16} aria-hidden="true" />
                {snapshot.mode === "demo"
                  ? "Public Demo Mode"
                  : "Live Household"}
              </span>
              <span className="copilot-pill">
                <CodeIcon size={16} aria-hidden="true" />
                Open Agentic Web v{manifest?.version ?? "0.3"}
              </span>
              <button
                type="button"
                className="copilot-pill copilot-pill-button"
                onClick={() => {
                  if (byokDetailsRef.current) {
                    byokDetailsRef.current.open = true;
                    byokDetailsRef.current.scrollIntoView({
                      behavior: "smooth",
                      block: "nearest",
                    });
                  }
                  setTimeout(() => apiKeyInputRef.current?.focus(), 120);
                }}
              >
                <GearIcon size={16} aria-hidden="true" />
                {byokReady
                  ? `BYOK: ${providerLabels[llmConfig.provider]} · Edit key`
                  : "Local mode · Set API key"}
              </button>
            </div>
          </div>

          <div className="copilot-stats" aria-label="Household week snapshot">
            <div className="copilot-stat">
              <span className="copilot-stat-label">
                <ArrowDownRightIcon
                  size={16}
                  className="ui-icon"
                  aria-hidden="true"
                />
                In
              </span>
              <span className="copilot-stat-value">
                {formatRupiah(snapshot.totals.income)}
              </span>
            </div>
            <div className="copilot-stat">
              <span className="copilot-stat-label">
                <ArrowUpRightIcon
                  size={16}
                  className="ui-icon"
                  aria-hidden="true"
                />
                Out
              </span>
              <span className="copilot-stat-value">
                {formatRupiah(snapshot.totals.expenses)}
              </span>
            </div>
            <div className="copilot-stat">
              <span className="copilot-stat-label">Net</span>
              <span className="copilot-stat-value">
                {formatRupiah(snapshot.totals.net)}
              </span>
            </div>
            <div className="copilot-stat">
              <span className="copilot-stat-label">Goals & follow-ups</span>
              <span className="copilot-stat-value">
                {snapshot.goals.length} goals · {snapshot.openActions.length}{" "}
                open
              </span>
            </div>
          </div>
        </header>

        {statusNotice && (
          <p
            className={statusNotice.kind === "error" ? "error" : "success"}
            role="status"
          >
            {statusNotice.text}
          </p>
        )}

        <div className="copilot-layout">
          <section className="copilot-panel" aria-label="Agent conversation">
            <div
              className="copilot-chips"
              role="group"
              aria-label="Quick prompts"
            >
              {quickPrompts.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="copilot-chip"
                  disabled={busy}
                  onClick={() => void handleSend(item)}
                >
                  {item}
                </button>
              ))}
              {snapshot.mode === "demo" && (
                <>
                  <button
                    type="button"
                    className="copilot-chip"
                    disabled={busy}
                    onClick={() => handleSampleImage("receipt")}
                  >
                    <ReceiptIcon
                      size={16}
                      aria-hidden="true"
                      style={{ marginRight: "0.35rem" }}
                    />
                    Try sample receipt OCR
                  </button>
                  <button
                    type="button"
                    className="copilot-chip"
                    disabled={busy}
                    onClick={() => handleSampleImage("note")}
                  >
                    Try sample note OCR
                  </button>
                </>
              )}
            </div>

            <div className="copilot-messages" role="log" aria-live="polite">
              {messages.map((msg) => (
                <article
                  key={msg.id}
                  className={`copilot-msg ${msg.role === "user" ? "copilot-msg--user" : ""}`}
                >
                  <div className="copilot-msg-meta">
                    <span>
                      {msg.role === "user" ? "You" : "Profam Copilot"} ·{" "}
                      {msg.createdAt}
                    </span>
                    {msg.role === "assistant" && (
                      <span>
                        {msg.engine === "byok" ? "BYOK LLM" : "Deterministic"}
                      </span>
                    )}
                  </div>

                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview.dataUrl}
                      alt={msg.imagePreview.name}
                      className="copilot-msg-image"
                    />
                  )}

                  <div className="copilot-msg-body">
                    {renderSimpleText(msg.content)}
                  </div>

                  {msg.ocrText && (
                    <details className="copilot-ocr-details">
                      <summary>Extracted image text</summary>
                      <pre className="copilot-ocr-pre">{msg.ocrText}</pre>
                    </details>
                  )}

                  {msg.drafts.map((draft) => {
                    const isConfirmed = confirmedDraftIds.has(draft.id);
                    const isDismissed = dismissedDraftIds.has(draft.id);
                    if (isDismissed) return null;
                    return (
                      <div key={draft.id} className="copilot-draft">
                        <div className="copilot-draft-head">
                          <strong>
                            {draft.type === "transaction"
                              ? `${draft.kind === "income" ? "Income" : "Expense"} draft`
                              : draft.type === "recap"
                                ? "Weekly meeting recap draft"
                                : `Goal draft (${draft.personName})`}
                          </strong>
                          <span className="copilot-pill">
                            {isConfirmed ? "Confirmed" : "Needs confirmation"}
                          </span>
                        </div>

                        {draft.type === "transaction" && (
                          <p className="copilot-muted">
                            <strong>{draft.label}</strong> ·{" "}
                            <span
                              style={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {formatRupiah(draft.amount)}
                            </span>{" "}
                            · {draft.date}
                            {draft.category ? ` · ${draft.category}` : ""}
                            {draft.source === "ocr" ? " · from image" : ""}
                          </p>
                        )}

                        {draft.type === "recap" && (
                          <>
                            <p className="copilot-muted">{draft.summary}</p>
                            <p className="copilot-muted">
                              Discussed totals: In {formatRupiah(draft.income)}{" "}
                              · Out {formatRupiah(draft.expenses)}
                            </p>
                            {draft.actions.length > 0 && (
                              <ul className="copilot-trace-list">
                                {draft.actions.map((action, idx) => (
                                  <li key={idx} className="copilot-trace-item">
                                    <strong>{action.adultName}:</strong>{" "}
                                    {action.description}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        )}

                        {draft.type === "goal" && (
                          <p className="copilot-muted">
                            <strong>{draft.title}</strong> ({draft.status})
                            {draft.nextStep ? ` — Next: ${draft.nextStep}` : ""}
                          </p>
                        )}

                        {!isConfirmed && (
                          <div className="copilot-draft-actions">
                            <button
                              type="button"
                              disabled={savingDraftId === draft.id}
                              onClick={() => void confirmDraft(draft)}
                            >
                              <CheckCircleIcon
                                size={18}
                                aria-hidden="true"
                                style={{ marginRight: "0.35rem" }}
                              />
                              {savingDraftId === draft.id
                                ? "Saving…"
                                : snapshot.mode === "demo"
                                  ? "Confirm & apply to demo"
                                  : "Confirm & save"}
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() =>
                                setDismissedDraftIds((prev) =>
                                  new Set(prev).add(draft.id),
                                )
                              }
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {msg.trace.length > 0 && (
                    <details className="copilot-trace">
                      <summary>
                        Agent trace ({msg.trace.length} step
                        {msg.trace.length === 1 ? "" : "s"})
                      </summary>
                      <ul className="copilot-trace-list">
                        {msg.trace.map((step) => (
                          <li key={step.id} className="copilot-trace-item">
                            <span className="copilot-trace-agent">
                              {agentLabels[step.agent]}
                            </span>
                            <span className="copilot-trace-action">
                              {step.action} ({step.effect})
                            </span>
                            <span>{step.summary}</span>
                            <span className="copilot-mono">
                              {step.durationMs}ms
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              ))}
            </div>

            <form className="copilot-composer" onSubmit={handleSubmit}>
              {attachment && (
                <div className="copilot-attachment-bar">
                  <img
                    src={attachment.dataUrl}
                    alt={attachment.name}
                    className="copilot-attachment-thumb"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{attachment.name}</strong>
                    <p className="copilot-muted">
                      Ready for {byokReady ? "BYOK Vision LLM" : "OCR / text"}{" "}
                      reading ({attachment.mode})
                    </p>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    aria-label="Remove attached image"
                    onClick={() => setAttachment(null)}
                  >
                    <TrashIcon size={18} aria-hidden="true" />
                  </button>
                </div>
              )}

              <label>
                Ask the copilot or paste receipt/meeting note text
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder='e.g. "Spent 85k on groceries today", "Draft our meeting recap", or paste receipt text'
                  disabled={busy}
                />
              </label>

              <div className="copilot-composer-row">
                <div className="copilot-upload-controls">
                  <label className="copilot-file-label">
                    <CameraIcon size={18} aria-hidden="true" />
                    Read image / receipt
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="copilot-file-input"
                      onChange={handleFileChange}
                      disabled={busy}
                    />
                  </label>
                  <select
                    className="copilot-mode-select"
                    aria-label="Image reading mode"
                    value={imageMode}
                    onChange={(e) =>
                      setImageMode(
                        e.target.value as "auto" | "receipt" | "note",
                      )
                    }
                  >
                    <option value="auto">Auto (receipt/note)</option>
                    <option value="receipt">Receipt → IDR draft</option>
                    <option value="note">Handwritten note</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busy || (!prompt.trim() && !attachment)}
                >
                  <PaperPlaneTiltIcon
                    size={18}
                    aria-hidden="true"
                    style={{ marginRight: "0.4rem" }}
                  />
                  {busy ? "Thinking…" : "Send"}
                </button>
              </div>
            </form>
          </section>

          <aside
            className="copilot-sidebar"
            aria-label="Agent configuration and spec"
          >
            <section className="copilot-panel">
              <details ref={byokDetailsRef} open>
                <summary
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                  }}
                >
                  <GearIcon size={18} className="ui-icon" aria-hidden="true" />
                  BYOK LLM & Vision Settings
                </summary>
                <form onSubmit={handleSaveByok}>
                  <p className="copilot-muted">
                    Keys stay strictly in this browser&apos;s localStorage and
                    call your chosen provider directly. Leave empty to use
                    deterministic local mode.
                  </p>
                  <label>
                    Provider
                    <select
                      value={llmConfig.provider}
                      onChange={(e) => {
                        const provider = e.target.value as LlmProvider;
                        setLlmConfig((prev) => ({
                          ...prev,
                          provider,
                          model: defaultModels[provider],
                          baseUrl: "",
                        }));
                        setAvailableModels([]);
                        setModelsNotice(null);
                      }}
                    >
                      <option value="openrouter">OpenRouter</option>
                      <option value="gemini">Google Gemini</option>
                      <option value="openai">OpenAI</option>
                      <option value="anthropic">Anthropic</option>
                      <option value="custom">Custom (OpenAI-compatible)</option>
                    </select>
                  </label>
                  <label>
                    API key (local browser only)
                    <input
                      ref={apiKeyInputRef}
                      type="password"
                      value={llmConfig.apiKey}
                      onChange={(e) =>
                        setLlmConfig((prev) => ({
                          ...prev,
                          apiKey: e.target.value,
                        }))
                      }
                      placeholder="sk-..."
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    Model
                    <input
                      type="text"
                      list="copilot-model-options"
                      value={llmConfig.model}
                      onChange={(e) =>
                        setLlmConfig((prev) => ({
                          ...prev,
                          model: e.target.value,
                        }))
                      }
                      placeholder={
                        defaultModels[llmConfig.provider] ||
                        "e.g. gpt-4o-mini or alibaba/qwen3.8-flash"
                      }
                    />
                    <datalist id="copilot-model-options">
                      {availableModels.map((modelName) => (
                        <option key={modelName} value={modelName} />
                      ))}
                    </datalist>
                  </label>
                  <div className="copilot-draft-actions">
                    <button
                      type="button"
                      className="secondary"
                      disabled={loadingModels || !llmConfig.apiKey.trim()}
                      onClick={() => void loadModelsFor(llmConfig)}
                    >
                      {loadingModels ? "Loading models…" : "Load models"}
                    </button>
                  </div>
                  <label>
                    Base URL (optional)
                    <input
                      type="url"
                      value={llmConfig.baseUrl ?? ""}
                      onChange={(e) =>
                        setLlmConfig((prev) => ({
                          ...prev,
                          baseUrl: e.target.value,
                        }))
                      }
                      placeholder={
                        providerBaseUrls[llmConfig.provider] ||
                        "https://api.example.com/v1"
                      }
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <span className="copilot-muted">
                      {llmConfig.provider === "custom"
                        ? "Required for custom providers. OpenAI-compatible base URL, ending in /v1."
                        : `Leave empty to use ${providerLabels[llmConfig.provider]}'s official endpoint. Set a URL only for a proxy or compatible gateway.`}
                    </span>
                  </label>
                  {modelsNotice && (
                    <p className="copilot-muted" role="status">
                      {modelsNotice}
                    </p>
                  )}
                  <div className="copilot-draft-actions">
                    <button type="submit">Save in browser</button>
                    {byokReady && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={handleClearByok}
                      >
                        Clear key
                      </button>
                    )}
                  </div>
                </form>
              </details>
            </section>

            <section className="copilot-panel copilot-panel--tint">
              <div className="copilot-empty-image">
                <img
                  src="/brand/cow-encouraging.webp"
                  alt=""
                  className="copilot-cow"
                />
                <div>
                  <h2 style={{ fontSize: "1.2rem", marginBottom: "0.2rem" }}>
                    Open Agentic Web
                  </h2>
                  <p className="copilot-muted">
                    Browser-native multi-agent network with public discovery &
                    human-confirmed writes.
                  </p>
                </div>
              </div>

              <div className="links" style={{ marginBlock: 0 }}>
                <a href="/agent-manifest.json" target="_blank" rel="noreferrer">
                  agent-manifest.json
                </a>
                <a
                  href="/profam_meeting_copilot.network.json"
                  target="_blank"
                  rel="noreferrer"
                >
                  network.json
                </a>
                <a href="/agent-runtime.js" target="_blank" rel="noreferrer">
                  agent-runtime.js
                </a>
                <a href="/links.json" target="_blank" rel="noreferrer">
                  links.json
                </a>
              </div>

              {manifestError && (
                <p className="error" role="alert">
                  {manifestError}
                </p>
              )}

              <form
                className="copilot-peer-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void loadPeer();
                }}
              >
                <label>
                  Peer network URL
                  <input
                    type="url"
                    value={peerUrl}
                    onChange={(event) => setPeerUrl(event.target.value)}
                    placeholder="https://peer.example/hello_peer"
                    autoComplete="off"
                  />
                </label>
                <button type="submit" className="secondary">
                  Load peer network
                </button>
                {peerNotice && (
                  <p className="copilot-muted" role="status">
                    {peerNotice}
                  </p>
                )}
              </form>

              {peerConsent && (
                <div
                  className="copilot-peer-consent"
                  role="dialog"
                  aria-labelledby="peer-consent-title"
                >
                  <h3 id="peer-consent-title">Allow peer contact?</h3>
                  <p>
                    Profam will fetch the public agent files from{" "}
                    <strong>{peerConsent.origin}</strong> to{" "}
                    {peerConsent.purpose}. Your API key stays on this site.
                  </p>
                  <div className="copilot-draft-actions">
                    <button
                      type="button"
                      onClick={() => {
                        peerConsent.resolve(true);
                        setPeerConsent(null);
                      }}
                    >
                      Allow
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        peerConsent.resolve(false);
                        setPeerConsent(null);
                      }}
                    >
                      Deny
                    </button>
                  </div>
                </div>
              )}

              <ul className="copilot-agent-list" aria-label="Agent graph">
                <li className="copilot-agent-card">
                  <strong>Coordinator (front agent)</strong>
                  <span className="copilot-muted">
                    Routes requests for the active Asia/Jakarta week.
                  </span>
                </li>
                <li className="copilot-agent-card">
                  <strong>Ledger Analyst</strong>
                  <span className="copilot-muted">
                    Whole-IDR analysis, NL drafts, and receipt/image OCR.
                  </span>
                </li>
                <li className="copilot-agent-card">
                  <strong>Goals Coach</strong>
                  <span className="copilot-muted">
                    Checks adult & assigned child goals and help requests.
                  </span>
                </li>
                <li className="copilot-agent-card">
                  <strong>Meeting Scribe</strong>
                  <span className="copilot-muted">
                    Drafts the 3-prompt recap + 1–3 follow-up actions.
                  </span>
                </li>
              </ul>

              {manifest && (
                <details>
                  <summary>
                    Registered site actions ({manifest.site_actions.length})
                  </summary>
                  <ul className="copilot-action-list">
                    {manifest.site_actions.map((action) => (
                      <li key={action.name} className="copilot-action-card">
                        <strong>
                          {action.name}{" "}
                          <span className="copilot-mono">
                            ({action.effect}
                            {action.requires_confirmation ? " · confirm" : ""})
                          </span>
                        </strong>
                        <span className="copilot-muted">
                          {action.description}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

            <section className="copilot-panel">
              {snapshot.mode === "demo" ? (
                <div className="links" style={{ marginBlock: 0 }}>
                  <Link className="button secondary" to="/account">
                    Sign in for your household
                  </Link>
                </div>
              ) : (
                snapshot.householdId && (
                  <div className="links" style={{ marginBlock: 0 }}>
                    <Link
                      to="/family/$householdId/meeting"
                      params={{ householdId: snapshot.householdId }}
                    >
                      Open Weekly meeting
                    </Link>
                    <Link
                      to="/family/$householdId/money"
                      params={{ householdId: snapshot.householdId }}
                    >
                      Open Family money
                    </Link>
                  </div>
                )
              )}
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
