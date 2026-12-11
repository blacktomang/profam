import { createServerFn } from "@tanstack/react-start";
import { dayjs } from "../../dates";
import { requireHousehold } from "../../server/household-access.server";
import { readEditableGoals } from "../goals/goals.server";
import {
  householdWeekInput,
  jakartaToday,
  jakartaWeek,
} from "../ledger/jakarta-week";
import { readLedgerWeek } from "../ledger/ledger.server";
import { latestCompletedWeek } from "../meeting/meeting-schedule";
import { readMeetingOverview } from "../meeting/meeting.server";

export const loadWeeklyOverview = createServerFn()
  .validator(householdWeekInput)
  .handler(async ({ data }) => {
    const { supabase, user } = await requireHousehold(data.householdId);
    const now = dayjs();
    const today = jakartaToday(now);
    const week = jakartaWeek(data.week ?? today);
    const [ledger, goals, meeting] = await Promise.all([
      readLedgerWeek(supabase, data.householdId, week),
      readEditableGoals(supabase, data.householdId, user.id, week),
      readMeetingOverview(supabase, data.householdId, week.monday, now),
    ]);
    const recent = ledger.entries[0];
    return {
      today,
      totals: ledger.totals,
      recent: recent ? { label: recent.label, amount: recent.amount } : null,
      goals,
      meeting,
      completedWeek: latestCompletedWeek(now),
    };
  });
