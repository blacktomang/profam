import { dayjs } from "../../dates";
import { jakartaToday, jakartaWeek, shiftDate } from "../ledger/jakarta-week";
import { summarizeMoney } from "../ledger/rupiah";
import type { HouseholdSnapshot } from "./agent-types";

export const demoAdultIds = {
  nadia: "11111111-1111-4111-8111-111111111111",
  bima: "22222222-2222-4222-8222-222222222222",
};

export const demoChildIds = {
  raka: "33333333-3333-4333-8333-333333333333",
};

/**
 * Dummy household snapshot for public Open Agentic Web evaluation.
 * Uses only fictional accounts, transactions, and goals.
 */
export function createDemoHouseholdSnapshot(now = dayjs()): HouseholdSnapshot {
  const today = jakartaToday(now);
  const week = jakartaWeek(today);
  const day = (offset: number) => {
    const candidate = shiftDate(week.monday, offset) ?? week.monday;
    return candidate <= week.sunday ? candidate : week.sunday;
  };

  const entries: HouseholdSnapshot["entries"] = [
    {
      id: "demo-tx-1",
      date: day(0),
      kind: "income",
      amount: "6500000",
      label: "Monthly freelance retainer",
      category: "Income",
    },
    {
      id: "demo-tx-2",
      date: day(1),
      kind: "expense",
      amount: "420000",
      label: "Weekly market groceries",
      category: "Groceries",
    },
    {
      id: "demo-tx-3",
      date: day(2),
      kind: "expense",
      amount: "350000",
      label: "PLN electricity token",
      category: "Utilities",
    },
    {
      id: "demo-tx-4",
      date: day(3),
      kind: "expense",
      amount: "185000",
      label: "Family dinner (soto & es teh)",
      category: "Dining",
    },
    {
      id: "demo-tx-5",
      date: day(4),
      kind: "expense",
      amount: "275000",
      label: "School workbook & stationery",
      category: "Kids",
    },
  ];

  const totals = summarizeMoney(entries);
  const previousWeek = jakartaWeek(week.previous ?? week.monday);

  return {
    mode: "demo",
    householdId: null,
    householdName: "Santoso Demo Household",
    today,
    week,
    totals,
    entries,
    adults: [
      { id: demoAdultIds.nadia, name: "Nadia" },
      { id: demoAdultIds.bima, name: "Bima" },
    ],
    editablePeople: [
      { kind: "adult", id: demoAdultIds.nadia, name: "Nadia" },
      { kind: "adult", id: demoAdultIds.bima, name: "Bima" },
      { kind: "child", id: demoChildIds.raka, name: "Raka (child)" },
    ],
    goals: [
      {
        id: "demo-goal-1",
        personKind: "adult",
        personId: demoAdultIds.nadia,
        personName: "Nadia",
        canEdit: true,
        title: "Cook lunch at home four days this week",
        nextStep: "Prep rice and stir-fry veggies on Sunday night",
        status: "in_progress",
        outcome: "Cooked three days so far and saved around Rp 120.000.",
        lesson: "Chopping garlic in advance saves 15 minutes every morning.",
        obstacle: "Thursday ran late after work.",
        helpNeeded: "Could Bima handle Tuesday evening dishwashing?",
      },
      {
        id: "demo-goal-2",
        personKind: "adult",
        personId: demoAdultIds.bima,
        personName: "Bima",
        canEdit: true,
        title: "Apply to two remote product roles",
        nextStep: "Send the second application before Friday evening",
        status: "in_progress",
        outcome: "Sent one application to a fintech team.",
        lesson: "Tailoring the summary section made it much clearer.",
        obstacle: "Unsure how to tighten the portfolio case study.",
        helpNeeded: "Need help reviewing my CV before sending the second.",
      },
      {
        id: "demo-goal-3",
        personKind: "child",
        personId: demoChildIds.raka,
        personName: "Raka (child)",
        canEdit: true,
        title: "Read one chapter before bedtime",
        nextStep: "Pick out the next adventure book from the shelf",
        status: "done",
        outcome: "Finished five chapters across the week.",
        lesson: "Reading right after brushing teeth made it easy to remember.",
        obstacle: "",
        helpNeeded: "",
      },
    ],
    recap: null,
    openActions: [
      {
        id: "demo-action-1",
        week: previousWeek.monday,
        description: "Review electricity plan and confirm auto-reminder",
        assigneeId: demoAdultIds.bima,
        assigneeName: "Bima",
        done: false,
      },
    ],
    upcomingMeeting: "Sun, 19:30 WIB",
  };
}

export const sampleReceiptText = `SUPERMARKET HARMONI
Tanggal: {TODAY}
Beras Pandan 5kg         Rp 78.000
Minyak Goreng 2L         Rp 36.000
Telur Ayam 1kg           Rp 28.500
Sayur & Buah Segar       Rp 42.500
TOTAL                    Rp 185.000
TUNAI                    Rp 200.000
KEMBALIAN                Rp 15.000`;

export const sampleNoteText = `Weekly meeting notes:
- Expense: Kids swim class Rp 150.000
- Income: Sold old stroller Rp 450.000
- Nadia goal: In progress - Meal prep Sunday, need help checking grocery list
- Follow-up (Bima): Compare internet plans before Sunday`;

export function buildSampleImageDataUrl(text: string, title: string): string {
  if (typeof document === "undefined") {
    return "";
  }
  const lines = text.split("\n");
  const canvas = document.createElement("canvas");
  canvas.width = 620;
  canvas.height = Math.max(280, 120 + lines.length * 34);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#FFFEFC";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#E5D8CC";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = "#4A2A1B";
  ctx.font = "bold 24px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(title, 42, 64);

  ctx.strokeStyle = "#E5D8CC";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, 80);
  ctx.lineTo(canvas.width - 42, 80);
  ctx.stroke();

  ctx.fillStyle = "#29170F";
  ctx.font = "20px ui-monospace, SFMono-Regular, Menlo, monospace";
  lines.forEach((line, index) => {
    ctx.fillText(line, 42, 118 + index * 34);
  });

  return canvas.toDataURL("image/png");
}
