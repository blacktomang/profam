import { formatWeek } from "../ledger/jakarta-week";
import { formatRupiah } from "../ledger/rupiah";
import type {
  AgentDraft,
  GoalDraft,
  HouseholdSnapshot,
  RecapDraft,
  SiteActionDescriptor,
  TransactionDraft,
} from "./agent-types";
import { parseReceiptOrNoteText } from "./receipt-ocr";

export function analyzeLedgerSnapshot(snapshot: HouseholdSnapshot) {
  const byCategory = new Map<string, bigint>();
  let topExpense: HouseholdSnapshot["entries"][number] | null = null;

  for (const entry of snapshot.entries) {
    if (entry.kind !== "expense") continue;
    const category = entry.category || "Uncategorized";
    const amount = BigInt(entry.amount);
    byCategory.set(category, (byCategory.get(category) ?? 0n) + amount);
    if (!topExpense || amount > BigInt(topExpense.amount)) {
      topExpense = entry;
    }
  }

  const categories = Array.from(byCategory.entries())
    .sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : 0))
    .map(([category, amount]) => ({
      category,
      amount: String(amount),
      formatted: formatRupiah(String(amount)),
    }));

  const income = BigInt(snapshot.totals.income);
  const expenses = BigInt(snapshot.totals.expenses);
  const net = BigInt(snapshot.totals.net);
  const spendRatio =
    income > 0n ? Number((expenses * 100n) / income) : expenses > 0n ? 100 : 0;

  return {
    weekLabel: formatWeek(snapshot.week),
    income: snapshot.totals.income,
    expenses: snapshot.totals.expenses,
    net: snapshot.totals.net,
    formattedTotals: {
      income: formatRupiah(snapshot.totals.income),
      expenses: formatRupiah(snapshot.totals.expenses),
      net: formatRupiah(snapshot.totals.net),
    },
    entryCount: snapshot.entries.length,
    spendRatio,
    topExpense: topExpense
      ? {
          label: topExpense.label,
          category: topExpense.category ?? "Uncategorized",
          amount: topExpense.amount,
          formatted: formatRupiah(topExpense.amount),
        }
      : null,
    categories,
    isDeficit: net < 0n,
  };
}

export function reviewGoalsSnapshot(
  snapshot: HouseholdSnapshot,
  personName?: string,
) {
  const filter = personName?.trim().toLowerCase();
  const goals = filter
    ? snapshot.goals.filter((goal) =>
        goal.personName.toLowerCase().includes(filter),
      )
    : snapshot.goals;

  return {
    total: goals.length,
    doneCount: goals.filter((goal) => goal.status === "done").length,
    inProgressCount: goals.filter((goal) => goal.status === "in_progress")
      .length,
    plannedCount: goals.filter((goal) => goal.status === "planned").length,
    helpRequests: goals
      .filter((goal) => goal.helpNeeded.trim().length > 0)
      .map((goal) => ({
        personName: goal.personName,
        title: goal.title,
        helpNeeded: goal.helpNeeded,
        obstacle: goal.obstacle,
      })),
    goals: goals.map((goal) => ({
      personName: goal.personName,
      personKind: goal.personKind,
      title: goal.title,
      status: goal.status,
      nextStep: goal.nextStep,
      outcome: goal.outcome,
      lesson: goal.lesson,
      obstacle: goal.obstacle,
      helpNeeded: goal.helpNeeded,
    })),
  };
}

export function createSiteActions(
  getSnapshot: () => HouseholdSnapshot,
  onQueueDraft: (draft: AgentDraft) => void,
): Record<string, SiteActionDescriptor> {
  return {
    get_household_week_state: {
      name: "get_household_week_state",
      effect: "read",
      description:
        "Read the active Asia/Jakarta Monday-Sunday week summary, ledger totals in IDR, goals, recap, and open follow-up actions.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => {
        const snapshot = getSnapshot();
        return {
          mode: snapshot.mode,
          householdName: snapshot.householdName,
          today: snapshot.today,
          week: snapshot.week,
          weekLabel: formatWeek(snapshot.week),
          totals: snapshot.totals,
          entryCount: snapshot.entries.length,
          entries: snapshot.entries,
          goals: snapshot.goals,
          adults: snapshot.adults,
          openActions: snapshot.openActions,
          hasRecap: Boolean(snapshot.recap),
          upcomingMeeting: snapshot.upcomingMeeting,
        };
      },
    },
    analyze_ledger: {
      name: "analyze_ledger",
      effect: "read",
      description:
        "Compute category spending breakdown, largest expense, cash flow ratio, and practical next-week saving suggestions in whole Indonesian rupiah.",
      inputSchema: {
        type: "object",
        properties: { focus: { type: "string" } },
        additionalProperties: false,
      },
      execute: () => analyzeLedgerSnapshot(getSnapshot()),
    },
    review_goals: {
      name: "review_goals",
      effect: "read",
      description:
        "Inspect weekly goals for adults and assigned children, highlighting statuses, obstacles, and help requests.",
      inputSchema: {
        type: "object",
        properties: { person_name: { type: "string" } },
        additionalProperties: false,
      },
      execute: (input) =>
        reviewGoalsSnapshot(
          getSnapshot(),
          typeof input.person_name === "string" ? input.person_name : undefined,
        ),
    },
    parse_receipt_image: {
      name: "parse_receipt_image",
      effect: "read",
      description:
        "Read a receipt or handwritten meeting note image (or pasted OCR text) to extract candidate IDR ledger entries or goal/action items.",
      inputSchema: {
        type: "object",
        properties: {
          text: { type: "string" },
          mode: { type: "string", enum: ["auto", "receipt", "note"] },
        },
        additionalProperties: false,
      },
      execute: (input) => {
        const snapshot = getSnapshot();
        const text = typeof input.text === "string" ? input.text : "";
        const mode =
          input.mode === "receipt" || input.mode === "note"
            ? input.mode
            : "auto";
        return parseReceiptOrNoteText(text, snapshot.today, mode);
      },
    },
    draft_transaction: {
      name: "draft_transaction",
      effect: "write",
      requiresConfirmation: true,
      description:
        "Prepare a validated positive whole-rupiah income or expense draft for human confirmation before saving to the shared ledger.",
      inputSchema: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["income", "expense"] },
          amount: { type: "string", pattern: "^[1-9][0-9]{0,15}$" },
          label: { type: "string", minLength: 1, maxLength: 100 },
          category: { type: "string", maxLength: 60 },
          date: { type: "string", pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
        },
        required: ["kind", "amount", "label", "date"],
        additionalProperties: false,
      },
      execute: (input) => {
        const draft: TransactionDraft = {
          type: "transaction",
          id: `tx-draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          kind: input.kind === "income" ? "income" : "expense",
          amount: String(input.amount),
          label: String(input.label).trim().slice(0, 100),
          category:
            typeof input.category === "string"
              ? input.category.trim().slice(0, 60)
              : "",
          date: String(input.date),
          source: "chat",
        };
        onQueueDraft(draft);
        return { queued: true, requiresConfirmation: true, draft };
      },
    },
    draft_goal_update: {
      name: "draft_goal_update",
      effect: "write",
      requiresConfirmation: true,
      description:
        "Prepare a weekly goal update draft for an authorized adult or assigned child profile, requiring human confirmation before saving.",
      inputSchema: {
        type: "object",
        properties: {
          person_name: { type: "string", minLength: 1 },
          title: { type: "string", minLength: 1, maxLength: 100 },
          status: { type: "string", enum: ["planned", "in_progress", "done"] },
          next_step: { type: "string", maxLength: 250 },
          outcome: { type: "string", maxLength: 250 },
          lesson: { type: "string", maxLength: 250 },
          obstacle: { type: "string", maxLength: 250 },
          help_needed: { type: "string", maxLength: 250 },
        },
        required: ["person_name", "title", "status"],
        additionalProperties: false,
      },
      execute: (input) => {
        const snapshot = getSnapshot();
        const name = String(input.person_name).toLowerCase();
        const person =
          snapshot.editablePeople.find((p) =>
            p.name.toLowerCase().includes(name),
          ) ?? snapshot.editablePeople[0];
        if (!person) {
          throw new Error("No editable person found in this household.");
        }
        const draft: GoalDraft = {
          type: "goal",
          id: `goal-draft-${Date.now().toString(36)}`,
          personKind: person.kind,
          personId: person.id,
          personName: person.name,
          title: String(input.title).trim().slice(0, 100),
          status:
            input.status === "done" || input.status === "in_progress"
              ? input.status
              : "planned",
          nextStep:
            typeof input.next_step === "string"
              ? input.next_step.trim().slice(0, 250)
              : "",
          outcome:
            typeof input.outcome === "string"
              ? input.outcome.trim().slice(0, 250)
              : "",
          lesson:
            typeof input.lesson === "string"
              ? input.lesson.trim().slice(0, 250)
              : "",
          obstacle:
            typeof input.obstacle === "string"
              ? input.obstacle.trim().slice(0, 250)
              : "",
          helpNeeded:
            typeof input.help_needed === "string"
              ? input.help_needed.trim().slice(0, 250)
              : "",
        };
        onQueueDraft(draft);
        return { queued: true, requiresConfirmation: true, draft };
      },
    },
    draft_meeting_recap: {
      name: "draft_meeting_recap",
      effect: "write",
      requiresConfirmation: true,
      description:
        "Prepare a weekly meeting recap addressing the three Profam prompts plus up to three follow-up actions assigned to active adults.",
      inputSchema: {
        type: "object",
        properties: {
          summary: { type: "string", minLength: 1, maxLength: 800 },
          actions: {
            type: "array",
            maxItems: 3,
          },
        },
        required: ["summary", "actions"],
        additionalProperties: false,
      },
      execute: (input) => {
        const snapshot = getSnapshot();
        const rawActions = Array.isArray(input.actions) ? input.actions : [];
        const actions = rawActions.slice(0, 3).map((item) => {
          const record = item as { description?: string; adult_name?: string };
          const wanted = (record.adult_name ?? "").toLowerCase();
          const adult =
            snapshot.adults.find((a) =>
              a.name.toLowerCase().includes(wanted),
            ) ?? snapshot.adults[0];
          return {
            description: String(record.description ?? "Follow up next week")
              .trim()
              .slice(0, 180),
            adultId: adult?.id ?? "",
            adultName: adult?.name ?? "Adult",
          };
        });
        const draft: RecapDraft = {
          type: "recap",
          id: `recap-draft-${Date.now().toString(36)}`,
          summary: String(input.summary).trim().slice(0, 800),
          income: snapshot.totals.income,
          expenses: snapshot.totals.expenses,
          actions,
        };
        onQueueDraft(draft);
        return { queued: true, requiresConfirmation: true, draft };
      },
    },
  };
}
