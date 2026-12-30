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
import { nextMeeting } from "../meeting/meeting-schedule";
import { readMeetingSchedule } from "../meeting/meeting-schedule.server";
import type { HouseholdSnapshot } from "./agent-types";

export const loadAgentHousehold = createServerFn()
  .validator(householdWeekInput)
  .handler(async ({ data }): Promise<HouseholdSnapshot> => {
    const { supabase, user } = await requireHousehold(data.householdId);
    const now = dayjs();
    const today = jakartaToday(now);
    const week = jakartaWeek(data.week ?? today);

    const [household, ledger, editableGoals, recap, actions, schedule] =
      await Promise.all([
        supabase
          .from("households")
          .select("name")
          .eq("id", data.householdId)
          .maybeSingle<{ name: string }>(),
        readLedgerWeek(supabase, data.householdId, week),
        readEditableGoals(supabase, data.householdId, user.id, week),
        supabase
          .from("meeting_recaps")
          .select("summary,income_total::text,expense_total::text")
          .eq("household_id", data.householdId)
          .eq("week_start", week.monday)
          .maybeSingle<{
            summary: string;
            income_total: string;
            expense_total: string;
          }>(),
        supabase
          .from("meeting_actions")
          .select("id,week_start,description,assigned_to,completed_at")
          .eq("household_id", data.householdId)
          .lte("week_start", week.monday)
          .is("completed_at", null)
          .order("week_start")
          .order("position")
          .returns<
            {
              id: string;
              week_start: string;
              description: string;
              assigned_to: string;
              completed_at: string | null;
            }[]
          >(),
        readMeetingSchedule(supabase, data.householdId),
      ]);

    const adultRows = await supabase
      .from("memberships")
      .select("user_id,display_name")
      .eq("household_id", data.householdId)
      .is("removed_at", null)
      .order("joined_at")
      .returns<{ user_id: string; display_name: string }[]>();

    if (household.error || recap.error || actions.error || adultRows.error) {
      throw new Error("Couldn't load household context for the copilot.");
    }

    const adultNames = new Map(
      adultRows.data.map((row) => [row.user_id, row.display_name]),
    );
    const editableKeys = new Set(
      editableGoals.editable.map((person) => `${person.kind}:${person.id}`),
    );
    const upcoming = schedule && nextMeeting(schedule, now);

    return {
      mode: "household",
      householdId: data.householdId,
      householdName: household.data?.name ?? "Your household",
      today,
      week,
      totals: ledger.totals,
      entries: ledger.entries.map((entry) => ({
        id: entry.id,
        date: entry.entry_date,
        kind: entry.kind,
        amount: entry.amount,
        label: entry.label,
        category: entry.category,
      })),
      goals: editableGoals.goals.map((goal) => {
        const personKind: "adult" | "child" = goal.adult_id ? "adult" : "child";
        const personId = goal.adult_id ?? goal.child_id ?? "";
        return {
          id: goal.id,
          personKind,
          personId,
          personName: goal.name,
          canEdit: editableKeys.has(`${personKind}:${personId}`),
          title: goal.title,
          nextStep: goal.next_step ?? "",
          status: goal.status,
          outcome: goal.outcome ?? "",
          lesson: goal.lesson ?? "",
          obstacle: goal.obstacle ?? "",
          helpNeeded: goal.help_needed ?? "",
        };
      }),
      adults: adultRows.data.map((row) => ({
        id: row.user_id,
        name: row.display_name,
      })),
      editablePeople: editableGoals.editable,
      recap: recap.data
        ? {
            summary: recap.data.summary,
            income: recap.data.income_total,
            expenses: recap.data.expense_total,
            net: String(
              BigInt(recap.data.income_total) -
                BigInt(recap.data.expense_total),
            ),
          }
        : null,
      openActions: actions.data.map((action) => ({
        id: action.id,
        week: action.week_start,
        description: action.description,
        assigneeId: action.assigned_to,
        assigneeName: adultNames.get(action.assigned_to) ?? "Adult",
        done: Boolean(action.completed_at),
      })),
      upcomingMeeting: upcoming?.label ?? null,
    };
  });
