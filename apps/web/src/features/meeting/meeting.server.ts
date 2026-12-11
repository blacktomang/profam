import "@tanstack/react-start/server-only";
import { dayjs } from "../../dates";
import { readMeetingSchedule } from "./meeting-schedule.server";
import { nextMeeting } from "./meeting-schedule";
import { requireHousehold } from "../../server/household-access.server";
import type { RequestSupabase } from "../../server/supabase.server";
import { readGoalsWeek } from "../goals/goals.server";
import { jakartaToday, jakartaWeek } from "../ledger/jakarta-week";
import { readLedgerWeek } from "../ledger/ledger.server";
import type { MeetingChange, MeetingFeedback } from "./meeting-input";

type RecapRow = {
  summary: string;
  income_total: string;
  expense_total: string;
};
type ActionRow = {
  id: string;
  week_start: string;
  description: string;
  assigned_to: string;
  completed_at: string | null;
};

export async function readMeetingOverview(
  supabase: RequestSupabase,
  householdId: string,
  monday: string,
  now: ReturnType<typeof dayjs>,
) {
  const [recap, openAction, schedule] = await Promise.all([
    supabase
      .from("meeting_recaps")
      .select("summary,week_start")
      .eq("household_id", householdId)
      .lte("week_start", monday)
      .order("week_start", { ascending: false })
      .limit(1)
      .maybeSingle<{ summary: string; week_start: string }>(),
    supabase
      .from("meeting_actions")
      .select("id,week_start,description,assigned_to")
      .eq("household_id", householdId)
      .lte("week_start", monday)
      .is("completed_at", null)
      .order("week_start")
      .order("position")
      .limit(1)
      .maybeSingle<Omit<ActionRow, "completed_at">>(),
    readMeetingSchedule(supabase, householdId),
  ]);
  if (recap.error || openAction.error)
    throw new Error("Couldn't load the meeting overview.");

  const action = openAction.data;
  const assignee = action
    ? await supabase
        .from("memberships")
        .select("display_name")
        .eq("household_id", householdId)
        .eq("user_id", action.assigned_to)
        .maybeSingle<{ display_name: string }>()
    : null;
  if (assignee?.error) throw new Error("Couldn't load the follow-up owner.");
  const upcoming = schedule && nextMeeting(schedule, now);
  return {
    upcoming: upcoming
      ? (upcoming.instant?.format("ddd, D MMM · HH:mm [WIB]") ??
        dayjs.utc(`${upcoming.date}T00:00:00.000Z`).format("ddd, D MMM"))
      : null,
    recap: recap.data,
    action: action
      ? {
          id: action.id,
          week: action.week_start,
          description: action.description,
          assignee: assignee?.data?.display_name ?? "Adult",
        }
      : null,
  };
}

export async function loadMeetingForAdult(
  householdId: string,
  selection?: string,
) {
  const { supabase } = await requireHousehold(householdId);
  const now = dayjs();
  const today = jakartaToday(now);
  const current = jakartaWeek(today);
  const selected = jakartaWeek(selection ?? today);
  const week = selected.monday <= current.monday ? selected : current;
  const [ledger, people, recap, actions, schedule] = await Promise.all([
    readLedgerWeek(supabase, householdId, week),
    readGoalsWeek(supabase, householdId, week.monday),
    supabase
      .from("meeting_recaps")
      .select("summary,income_total::text,expense_total::text")
      .eq("household_id", householdId)
      .eq("week_start", week.monday)
      .maybeSingle<RecapRow>(),
    supabase
      .from("meeting_actions")
      .select("id,week_start,description,assigned_to,completed_at")
      .eq("household_id", householdId)
      .lte("week_start", week.monday)
      .or(`week_start.eq.${week.monday},completed_at.is.null`)
      .order("week_start")
      .order("position")
      .returns<ActionRow[]>(),
    readMeetingSchedule(supabase, householdId),
  ]);
  if (recap.error || actions.error)
    throw new Error("Couldn't load the meeting.");
  const names = new Map(
    people.adults.map((adult) => [adult.user_id, adult.display_name]),
  );
  const loadedActions = actions.data.map((action) => ({
    id: action.id,
    week: action.week_start,
    description: action.description,
    assignee: names.get(action.assigned_to) ?? "Adult",
    done: Boolean(action.completed_at),
  }));
  const upcoming = schedule && nextMeeting(schedule, now);
  return {
    week,
    completedWeek: current.previous,
    upcoming: upcoming?.label ?? null,
    hasCalendar: Boolean(upcoming?.instant),
    allowNext: Boolean(week.next && week.next <= current.monday),
    totals: ledger.totals,
    goals: people.goals,
    adults: people.adults
      .filter((adult) => !adult.removed_at)
      .map((adult) => ({
        id: adult.user_id,
        name: adult.display_name,
      })),
    recap: recap.data
      ? {
          summary: recap.data.summary,
          totals: {
            income: recap.data.income_total,
            expenses: recap.data.expense_total,
            net: String(
              BigInt(recap.data.income_total) -
                BigInt(recap.data.expense_total),
            ),
          },
        }
      : null,
    actions: loadedActions.filter((action) => action.week === week.monday),
    olderActions: loadedActions.filter((action) => action.week < week.monday),
  };
}

export async function changeMeeting(
  input: MeetingChange,
): Promise<MeetingFeedback> {
  const { supabase } = await requireHousehold(input.householdId);
  if (input.operation === "complete") {
    const { data, error } = await supabase.rpc("complete_meeting_action", {
      target: input.householdId,
      action_id: input.actionId,
    });
    return data === true && !error
      ? { success: true, refresh: true, message: "Action marked done." }
      : {
          success: false,
          message:
            "Couldn't mark the action done. Refresh the meeting and try again.",
        };
  }

  const { data, error } = await supabase.rpc("save_meeting", {
    target: input.householdId,
    meeting_week: input.week,
    recap_summary: input.summary,
    discussed_income: input.income,
    discussed_expenses: input.expenses,
    initial_actions: input.actions,
  });
  if (error)
    return {
      success: false,
      message: "Couldn't save the recap. Your input is available to retry.",
    };
  switch (data) {
    case "saved":
      return { success: true, refresh: true, message: "Meeting recap saved." };
    case "already_saved":
      return {
        success: false,
        openSaved: true,
        message:
          "A recap already exists for this week. Your draft is still available here.",
      };
    case "ledger_changed":
      return {
        success: false,
        refresh: true,
        message:
          "The ledger totals changed while this meeting was open. Review the updated totals and save again.",
      };
    case "inactive_assignee":
      return {
        success: false,
        refresh: true,
        message:
          "An action assignee is no longer active. Choose an active adult and save again.",
      };
    default:
      return {
        success: false,
        message:
          "Couldn't confirm the recap. Your input is available to retry.",
      };
  }
}
