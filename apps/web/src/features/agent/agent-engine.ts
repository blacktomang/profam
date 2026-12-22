import { formatWeek } from "../ledger/jakarta-week";
import { formatRupiah } from "../ledger/rupiah";
import type {
  AgentDraft,
  AgentId,
  AgentTraceStep,
  HouseholdSnapshot,
  ImageAttachment,
  LlmConfig,
  RecapDraft,
  TransactionDraft,
} from "./agent-types";
import { callByokLlm } from "./llm-client";
import {
  detectTextInBrowser,
  inferCategory,
  parseReceiptOrNoteText,
  parseRupiahAmount,
} from "./receipt-ocr";
import { analyzeLedgerSnapshot, reviewGoalsSnapshot } from "./site-actions";

export type CopilotTurnResult = {
  reply: string;
  engine: "byok" | "deterministic";
  trace: AgentTraceStep[];
  drafts: AgentDraft[];
  ocrText?: string;
};

function traceStep(
  agent: AgentId,
  action: string,
  effect: "read" | "write" | "route",
  summary: string,
  startedAt: number,
): AgentTraceStep {
  return {
    id: `${agent}-${action}-${Math.random().toString(36).slice(2, 7)}`,
    agent,
    action,
    effect,
    summary,
    durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
  };
}

function buildRecapDraftFromSnapshot(snapshot: HouseholdSnapshot): RecapDraft {
  const money = analyzeLedgerSnapshot(snapshot);
  const goals = reviewGoalsSnapshot(snapshot);
  const topLine = money.topExpense
    ? `Largest expense: ${money.topExpense.label} (${money.topExpense.formatted}).`
    : "No expenses recorded yet.";
  const helpLine = goals.helpRequests.length
    ? `Help needed: ${goals.helpRequests.map((h) => `${h.personName} (${h.helpNeeded})`).join("; ")}.`
    : "No open help requests this week.";

  const summary = [
    `1) Money (${money.weekLabel}): In ${money.formattedTotals.income}, Out ${money.formattedTotals.expenses}, Net ${money.formattedTotals.net}. ${topLine}`,
    `2) Save/earn next week: ${money.topExpense ? `Review ${money.topExpense.category} spend` : "Keep logging shared expenses"} and aim for a positive buffer.`,
    `3) Goals & support: ${goals.doneCount} done, ${goals.inProgressCount} in progress, ${goals.plannedCount} planned. ${helpLine}`,
  ]
    .join(" ")
    .slice(0, 800);

  const actions: RecapDraft["actions"] = [];
  const defaultAdult = snapshot.adults[0];
  const secondAdult = snapshot.adults[1] ?? defaultAdult;

  if (goals.helpRequests[0] && secondAdult) {
    actions.push({
      description:
        `Support ${goals.helpRequests[0].personName}: ${goals.helpRequests[0].helpNeeded}`.slice(
          0,
          180,
        ),
      adultId: secondAdult.id,
      adultName: secondAdult.name,
    });
  }
  if (money.topExpense && defaultAdult) {
    actions.push({
      description:
        `Review ${money.topExpense.category} budget before next Sunday's meeting`.slice(
          0,
          180,
        ),
      adultId: defaultAdult.id,
      adultName: defaultAdult.name,
    });
  }
  if (actions.length === 0 && defaultAdult) {
    actions.push({
      description:
        "Check in on everyone's next weekly goal before Sunday evening",
      adultId: defaultAdult.id,
      adultName: defaultAdult.name,
    });
  }

  return {
    type: "recap",
    id: `recap-draft-${Date.now().toString(36)}`,
    summary,
    income: snapshot.totals.income,
    expenses: snapshot.totals.expenses,
    actions: actions.slice(0, 3),
  };
}

function tryParseInlineTransaction(
  prompt: string,
  snapshot: HouseholdSnapshot,
): TransactionDraft | null {
  const amount = parseRupiahAmount(prompt);
  if (!amount) return null;
  if (
    !/\b(spent|spend|bought|buy|paid|pay|log|add|record|received|earned|salary|income|expense|beli|bayar|gaji|masuk|keluar|catat)\b/i.test(
      prompt,
    )
  ) {
    return null;
  }

  const kind: "income" | "expense" =
    /\b(received|earned|salary|income|bonus|sold|refund|freelance|gaji|masuk|jual|pemasukan)\b/i.test(
      prompt,
    )
      ? "income"
      : "expense";

  const label = prompt
    .replace(
      /\b(please|can you|log|add|record|spent|spend|bought|buy|paid|pay|received|earned|an?|for|on|today|yesterday|catat|tolong|beli|bayar|expense|income)\b/gi,
      " ",
    )
    .replace(/rp\.?\s*\d[\d.,]*\s*(jt|juta|rb|ribu|k|m)?/gi, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(jt|juta|rb|ribu|k)\b/gi, " ")
    .replace(/\b\d{1,3}(?:[.,]\d{3})+\b/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[-:,\s]+|[-:,\s]+$/g, "")
    .trim();

  return {
    type: "transaction",
    id: `tx-draft-${Date.now().toString(36)}`,
    kind,
    amount,
    label: (
      label || (kind === "income" ? "Shared income" : "Shared expense")
    ).slice(0, 100),
    category: inferCategory(prompt, kind),
    date: snapshot.today,
    source: "chat",
  };
}

function tryExtractJsonBlock(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ?? text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

export async function runCopilotTurn(params: {
  prompt: string;
  snapshot: HouseholdSnapshot;
  llmConfig: LlmConfig | null;
  image?: ImageAttachment;
}): Promise<CopilotTurnResult> {
  const { prompt, snapshot, llmConfig, image } = params;
  const trace: AgentTraceStep[] = [];
  const drafts: AgentDraft[] = [];
  const t0 = performance.now();

  trace.push(
    traceStep(
      "meeting_coordinator",
      "get_household_week_state",
      "read",
      `Loaded ${snapshot.householdName} (${formatWeek(snapshot.week)})`,
      t0,
    ),
  );

  // BYOK Vision/LLM path when user has configured an API key in-browser.
  if (llmConfig && llmConfig.apiKey.trim()) {
    const tLlm = performance.now();
    const money = analyzeLedgerSnapshot(snapshot);
    const goals = reviewGoalsSnapshot(snapshot);
    const systemPrompt = [
      "You are the Profam Open Agentic Web Weekly Meeting Copilot.",
      "Coordinate three specialists internally: ledger_analyst, goals_coach, meeting_scribe.",
      "Use positive whole Indonesian rupiah (IDR) only. Timezone is Asia/Jakarta (Monday-Sunday).",
      "Never claim changes are already saved; return structured JSON drafts inside a ```json``` code block for human confirmation.",
      'When drafting a transaction, receipt OCR result, or recap, emit JSON matching: {"agent":"ledger_analyst|goals_coach|meeting_scribe","ocr_text":"optional","transactions":[{"kind":"expense|income","amount":"digits","label":"short label","category":"optional","date":"YYYY-MM-DD"}],"recap":{"summary":"<=800 chars","actions":[{"description":"<=180 chars","adult_name":"name"}]}}',
      "Keep your prose concise, warm, and practical (under 180 words).",
    ].join("\n");

    const userPrompt = [
      `Household context: ${JSON.stringify({
        householdName: snapshot.householdName,
        today: snapshot.today,
        week: snapshot.week,
        totals: money.formattedTotals,
        categories: money.categories,
        goals: goals.goals,
        adults: snapshot.adults.map((a) => a.name),
        openActions: snapshot.openActions.map((a) => ({
          description: a.description,
          assignee: a.assigneeName,
        })),
      })}`,
      image
        ? `Attached image: "${image.name}" (mode: ${image.mode}). Read all visible text accurately (receipt totals or handwritten meeting notes) and extract structured IDR transaction drafts.`
        : "",
      `User request: ${prompt || (image ? "Read this image and extract actionable drafts." : "Give us a quick weekly check-in.")}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const rawReply = await callByokLlm({
        config: llmConfig,
        systemPrompt,
        userPrompt,
        image,
      });
      const parsed = tryExtractJsonBlock(rawReply);
      const selectedAgent: AgentId =
        parsed?.agent === "ledger_analyst" ||
        parsed?.agent === "goals_coach" ||
        parsed?.agent === "meeting_scribe"
          ? parsed.agent
          : image
            ? "ledger_analyst"
            : "meeting_scribe";

      trace.push(
        traceStep(
          selectedAgent,
          image ? "parse_receipt_image" : "analyze_household_context",
          "read",
          `Ran ${llmConfig.provider} (${llmConfig.model}) in-browser`,
          tLlm,
        ),
      );

      if (Array.isArray(parsed?.transactions)) {
        parsed.transactions.forEach((item, index) => {
          const rec = item as Record<string, unknown>;
          const amount =
            typeof rec.amount === "string" || typeof rec.amount === "number"
              ? parseRupiahAmount(String(rec.amount))
              : null;
          if (!amount) return;
          const draft: TransactionDraft = {
            type: "transaction",
            id: `byok-tx-${Date.now().toString(36)}-${index}`,
            kind: rec.kind === "income" ? "income" : "expense",
            amount,
            label: String(rec.label ?? "Receipt entry")
              .trim()
              .slice(0, 100),
            category:
              typeof rec.category === "string"
                ? rec.category.trim().slice(0, 60)
                : inferCategory(
                    String(rec.label ?? ""),
                    rec.kind === "income" ? "income" : "expense",
                  ),
            date:
              typeof rec.date === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(rec.date)
                ? rec.date
                : snapshot.today,
            source: image ? "ocr" : "chat",
          };
          drafts.push(draft);
        });
        if (drafts.length > 0) {
          trace.push(
            traceStep(
              "ledger_analyst",
              "draft_transaction",
              "write",
              `Queued ${drafts.length} draft(s) for confirmation`,
              tLlm,
            ),
          );
        }
      }

      if (parsed?.recap && typeof parsed.recap === "object") {
        const recapObj = parsed.recap as {
          summary?: string;
          actions?: { description?: string; adult_name?: string }[];
        };
        if (recapObj.summary) {
          const rawActions = Array.isArray(recapObj.actions)
            ? recapObj.actions
            : [];
          drafts.push({
            type: "recap",
            id: `byok-recap-${Date.now().toString(36)}`,
            summary: recapObj.summary.trim().slice(0, 800),
            income: snapshot.totals.income,
            expenses: snapshot.totals.expenses,
            actions: rawActions.slice(0, 3).map((act) => {
              const wanted = (act.adult_name ?? "").toLowerCase();
              const adult =
                snapshot.adults.find((a) =>
                  a.name.toLowerCase().includes(wanted),
                ) ?? snapshot.adults[0];
              return {
                description: String(act.description ?? "Follow up next week")
                  .trim()
                  .slice(0, 180),
                adultId: adult?.id ?? "",
                adultName: adult?.name ?? "Adult",
              };
            }),
          });
          trace.push(
            traceStep(
              "meeting_scribe",
              "draft_meeting_recap",
              "write",
              "Queued meeting recap draft for confirmation",
              tLlm,
            ),
          );
        }
      }

      const cleanedReply = rawReply
        .replace(/```(?:json)?[\s\S]*?```/gi, "")
        .trim();
      return {
        reply: cleanedReply || "Ready — review the draft card(s) below.",
        engine: "byok",
        trace,
        drafts,
        ocrText:
          typeof parsed?.ocr_text === "string" ? parsed.ocr_text : undefined,
      };
    } catch (error) {
      trace.push(
        traceStep(
          "meeting_coordinator",
          "fallback_router",
          "route",
          `BYOK call failed (${error instanceof Error ? error.message : "unknown error"}); using local deterministic mode.`,
          tLlm,
        ),
      );
    }
  }

  // Deterministic local fallback path (works offline with zero API key!)
  if (image) {
    const tOcr = performance.now();
    const detectedText = await detectTextInBrowser(image);
    if (!detectedText) {
      trace.push(
        traceStep(
          "ledger_analyst",
          "parse_receipt_image",
          "read",
          "No API key & browser TextDetector unavailable",
          tOcr,
        ),
      );
      return {
        reply:
          "I attached your image, but this browser doesn't expose the native TextDetector API and no BYOK Vision key is configured. Add an OpenRouter / Gemini / OpenAI / Anthropic key in LLM Settings for direct image reading — or paste the receipt/note text into the message box and I'll extract validated IDR drafts instantly.",
        engine: "deterministic",
        trace,
        drafts: [],
      };
    }

    const parsed = parseReceiptOrNoteText(
      detectedText,
      snapshot.today,
      image.mode,
    );
    trace.push(
      traceStep(
        "ledger_analyst",
        "parse_receipt_image",
        "read",
        `Extracted ${parsed.transactions.length} entry draft(s) and ${parsed.noteBullets.length} note(s)`,
        tOcr,
      ),
    );
    drafts.push(...parsed.transactions);
    if (parsed.transactions.length > 0) {
      trace.push(
        traceStep(
          "ledger_analyst",
          "draft_transaction",
          "write",
          `Queued ${parsed.transactions.length} transaction draft(s) for confirmation`,
          tOcr,
        ),
      );
    }
    const bulletSummary = parsed.noteBullets.length
      ? `\n\nOther note items spotted:\n${parsed.noteBullets.map((b) => `- ${b}`).join("\n")}`
      : "";
    const txSummary = parsed.transactions.length
      ? `I read **${image.name}** (${parsed.detectedMode}) and drafted ${parsed.transactions.length} positive whole-IDR ${parsed.transactions.length === 1 ? "entry" : "entries"} for your confirmation below.`
      : `I read **${image.name}**, but didn't spot a clear rupiah amount. Try pasting or refining the text so I can prepare a draft.`;

    return {
      reply: `${txSummary}${bulletSummary}`,
      engine: "deterministic",
      trace,
      drafts,
      ocrText: parsed.rawText,
    };
  }

  const normalized = prompt.trim();
  const inlineTx = tryParseInlineTransaction(normalized, snapshot);
  if (inlineTx) {
    const tTx = performance.now();
    drafts.push(inlineTx);
    trace.push(
      traceStep(
        "ledger_analyst",
        "draft_transaction",
        "write",
        `Prepared ${inlineTx.kind} draft: ${formatRupiah(inlineTx.amount)}`,
        tTx,
      ),
    );
    return {
      reply: `Got it — I drafted a **${inlineTx.kind}** entry for **${inlineTx.label}** (${formatRupiah(inlineTx.amount)}, ${inlineTx.date}, category: ${inlineTx.category || "Uncategorized"}). Review and confirm below before it is saved.`,
      engine: "deterministic",
      trace,
      drafts,
    };
  }

  // Multi-line pasted receipt/note text without an image attachment
  if (normalized.includes("\n") && parseRupiahAmount(normalized)) {
    const tText = performance.now();
    const parsed = parseReceiptOrNoteText(normalized, snapshot.today, "auto");
    drafts.push(...parsed.transactions);
    trace.push(
      traceStep(
        "ledger_analyst",
        "parse_receipt_image",
        "read",
        `Parsed pasted text into ${parsed.transactions.length} draft(s)`,
        tText,
      ),
    );
    if (parsed.transactions.length > 0) {
      return {
        reply: `I parsed your pasted ${parsed.detectedMode} and queued ${parsed.transactions.length} IDR transaction draft(s) for confirmation below.${parsed.noteBullets.length ? `\n\nAlso noted:\n${parsed.noteBullets.map((b) => `- ${b}`).join("\n")}` : ""}`,
        engine: "deterministic",
        trace,
        drafts,
        ocrText: parsed.rawText,
      };
    }
  }

  const wantsRecap =
    /\b(recap|meeting|summary|summarize|agenda|prompt|follow[- ]?up|wrap up|rangkum|rapat)\b/i.test(
      normalized,
    );
  const wantsGoals =
    /\b(goal|help|blocker|obstacle|stuck|progress|done|child|raka|nadia|bima|target|bantu)\b/i.test(
      normalized,
    );
  const wantsMoney =
    /\b(money|ledger|cash|spend|spent|expense|income|budget|save|saving|rupiah|idr|total|net|uang|pengeluaran|pemasukan|hemat)\b/i.test(
      normalized,
    );

  if (wantsRecap || (!wantsGoals && !wantsMoney)) {
    const tM = performance.now();
    const money = analyzeLedgerSnapshot(snapshot);
    trace.push(
      traceStep(
        "ledger_analyst",
        "analyze_ledger",
        "read",
        `In ${money.formattedTotals.income} · Out ${money.formattedTotals.expenses}`,
        tM,
      ),
    );
    const tG = performance.now();
    const goals = reviewGoalsSnapshot(snapshot);
    trace.push(
      traceStep(
        "goals_coach",
        "review_goals",
        "read",
        `${goals.total} goals, ${goals.helpRequests.length} help request(s)`,
        tG,
      ),
    );
    const tS = performance.now();
    const recap = buildRecapDraftFromSnapshot(snapshot);
    drafts.push(recap);
    trace.push(
      traceStep(
        "meeting_scribe",
        "draft_meeting_recap",
        "write",
        `Drafted recap + ${recap.actions.length} follow-up action(s)`,
        tS,
      ),
    );
    return {
      reply: [
        `Here is your **${formatWeek(snapshot.week)}** weekly meeting brief:`,
        `1. **What came in and went out?** In ${money.formattedTotals.income}, Out ${money.formattedTotals.expenses}, Net ${money.formattedTotals.net}${money.topExpense ? ` (largest: ${money.topExpense.label} — ${money.topExpense.formatted})` : ""}.`,
        `2. **What could we save or earn next week?** ${money.topExpense ? `Focus on ${money.topExpense.category} (${money.spendRatio}% of income spent so far).` : "Keep logging shared entries to surface savings patterns."}`,
        `3. **What did each person learn or need help with?** ${goals.helpRequests.length ? goals.helpRequests.map((h) => `${h.personName}: ${h.helpNeeded}`).join(" · ") : "No blockers or help requests recorded yet."}`,
        `\nI prepared a recap draft with ${recap.actions.length} follow-up action(s) below. Edit or confirm when ready.`,
      ].join("\n"),
      engine: "deterministic",
      trace,
      drafts,
    };
  }

  if (wantsMoney) {
    const tM = performance.now();
    const money = analyzeLedgerSnapshot(snapshot);
    trace.push(
      traceStep(
        "ledger_analyst",
        "analyze_ledger",
        "read",
        `Analyzed ${money.entryCount} ledger entry/entries`,
        tM,
      ),
    );
    const categoryLines = money.categories
      .slice(0, 4)
      .map((c) => `- ${c.category}: ${c.formatted}`)
      .join("\n");
    return {
      reply: [
        `**Shared money (${money.weekLabel})**`,
        `- In: ${money.formattedTotals.income}`,
        `- Out: ${money.formattedTotals.expenses}`,
        `- Net: ${money.formattedTotals.net} (${money.spendRatio}% of income spent)`,
        categoryLines ? `\n**Top categories:**\n${categoryLines}` : "",
        money.topExpense
          ? `\nNext-week idea: double-check **${money.topExpense.category}** (${money.topExpense.label}, ${money.topExpense.formatted}). Tip: say *"bought coffee 45k today"* or upload a receipt photo to draft an entry.`
          : "\nAdd an entry or upload a receipt photo to start tracking.",
      ]
        .filter(Boolean)
        .join("\n"),
      engine: "deterministic",
      trace,
      drafts,
    };
  }

  // Goals focus
  const tG = performance.now();
  const goals = reviewGoalsSnapshot(snapshot);
  trace.push(
    traceStep(
      "goals_coach",
      "review_goals",
      "read",
      `Reviewed ${goals.total} weekly goal(s)`,
      tG,
    ),
  );
  if (goals.total === 0) {
    return {
      reply:
        "No weekly goals are recorded for this week yet. Add one goal per person (planned, in progress, or done) so the family can check in during Sunday's meeting.",
      engine: "deterministic",
      trace,
      drafts,
    };
  }
  const lines = goals.goals.map((goal) => {
    const statusLabel =
      goal.status === "done"
        ? "Done"
        : goal.status === "in_progress"
          ? "In progress"
          : "Planned";
    const help = goal.helpNeeded ? ` — Help needed: *${goal.helpNeeded}*` : "";
    return `- **${goal.personName}** (${statusLabel}): ${goal.title}${help}`;
  });
  return {
    reply: [
      `**Weekly goals check-in (${goals.doneCount} done · ${goals.inProgressCount} in progress · ${goals.plannedCount} planned):**`,
      ...lines,
      goals.helpRequests.length
        ? `\nDiscussion spotlight: **${goals.helpRequests.length}** ${goals.helpRequests.length === 1 ? "person asked" : "people asked"} for support this week.`
        : "\nEveryone looks clear right now — celebrate the wins!",
    ].join("\n"),
    engine: "deterministic",
    trace,
    drafts,
  };
}
