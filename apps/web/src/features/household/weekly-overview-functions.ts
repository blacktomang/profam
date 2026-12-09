import { createServerFn } from "@tanstack/react-start";
import { requireHousehold } from "../../server/household-access.server";
import { readEditableGoals } from "../goals/goals.server";
import {
  householdWeekInput,
  jakartaToday,
  jakartaWeek,
} from "../ledger/jakarta-week";
import { readLedgerWeek } from "../ledger/ledger.server";

export const loadWeeklyOverview = createServerFn()
  .validator(householdWeekInput)
  .handler(async ({ data }) => {
    const { supabase, user } = await requireHousehold(data.householdId);
    const today = jakartaToday();
    const week = jakartaWeek(data.week ?? today);
    const [ledger, goals] = await Promise.all([
      readLedgerWeek(supabase, data.householdId, week),
      readEditableGoals(supabase, data.householdId, user.id, week),
    ]);
    return { today, userId: user.id, totals: ledger.totals, goals };
  });
