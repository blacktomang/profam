import "@tanstack/react-start/server-only";
import { z } from "zod";
import { requireHousehold } from "../../server/household-access.server";
import type { RequestSupabase } from "../../server/supabase.server";
import { calendarDate, jakartaToday, jakartaWeek } from "./jakarta-week";
import type { LedgerChange, LedgerFeedback } from "./ledger-input";
import { summarizeMoney } from "./rupiah";

const ledgerRows = z.array(
  z.object({
    id: z.uuid(),
    created_by: z.uuid(),
    entry_date: calendarDate,
    kind: z.enum(["income", "expense"]),
    amount: z.string().regex(/^\d+$/),
    label: z.string(),
    category: z.string().nullable(),
  }),
);

export async function readLedgerWeek(
  supabase: RequestSupabase,
  householdId: string,
  week: ReturnType<typeof jakartaWeek>,
) {
  const { data, error } = await supabase.rpc("read_ledger_week", {
    target: householdId,
    week_start: week.monday,
    week_end: week.sunday,
  });
  if (error) throw new Error("Couldn't load shared transactions.");
  const entries = ledgerRows.parse(data);
  return { entries, totals: summarizeMoney(entries) };
}

export async function loadLedgerForAdult(
  householdId: string,
  selection?: string,
) {
  const { supabase, user } = await requireHousehold(householdId);
  const today = jakartaToday();
  const week = jakartaWeek(selection ?? today);
  return {
    ...(await readLedgerWeek(supabase, householdId, week)),
    today,
    week,
    userId: user.id,
  };
}

export async function changeLedger(
  input: LedgerChange,
): Promise<LedgerFeedback> {
  const { supabase } = await requireHousehold(input.householdId);
  if (input.operation === "delete") {
    const result = await supabase.rpc("delete_transaction", {
      target: input.householdId,
      entry: input.id,
    });
    return result.data === true && !result.error
      ? { success: true, message: "Transaction deleted." }
      : {
          message:
            "Couldn't delete this transaction. Refresh the ledger and try again.",
        };
  }
  const transaction = {
    target: input.householdId,
    happened_on: input.date,
    direction: input.kind,
    rupiah: Number(input.amount),
    summary: input.label,
    entry_category: input.category,
  };
  if (input.operation === "correct") {
    const result = await supabase.rpc("correct_transaction", {
      ...transaction,
      entry: input.id,
    });
    return result.data === true && !result.error
      ? { success: true, message: "Transaction corrected." }
      : {
          message:
            "Couldn't correct this transaction. Refresh the ledger and try again.",
        };
  }

  const result = await supabase.rpc("add_transaction", {
    ...transaction,
    submission: input.requestId,
  });
  if (result.error)
    return {
      message:
        "Couldn't save the transaction. Your draft is available to retry.",
    };
  switch (result.data) {
    case "created":
      return {
        success: true,
        clearDraft: true,
        message: "Transaction added to Family money.",
      };
    case "repeated":
      return {
        success: true,
        clearDraft: true,
        message: "This transaction was already saved.",
      };
    case "deleted":
      return {
        clearDraft: true,
        message: "This earlier submission was deleted from the ledger.",
      };
    case "conflict":
      return {
        clearDraft: true,
        message:
          "This submission was already recorded. Open Family money to review or correct it.",
      };
    default:
      return {
        message:
          "Couldn't confirm the transaction. Your draft is available to retry.",
      };
  }
}
