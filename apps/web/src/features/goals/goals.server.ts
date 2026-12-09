import "@tanstack/react-start/server-only";
import type { RequestSupabase } from "../../server/supabase.server";
import { requireHousehold } from "../../server/household-access.server";
import { readChildProfiles } from "../children/child-profiles.server";
import { type jakartaWeek } from "../ledger/jakarta-week";
import type { GoalChange, goalStatus } from "./goal-input";
import type { z } from "zod";

type GoalRow = {
  id: string;
  adult_id: string | null;
  child_id: string | null;
  title: string;
  next_step: string | null;
  status: z.infer<typeof goalStatus>;
  outcome: string | null;
  lesson: string | null;
  obstacle: string | null;
  help_needed: string | null;
};

export type GoalPerson = { kind: "adult" | "child"; id: string; name: string };

export async function readGoalsWeek(
  supabase: RequestSupabase,
  householdId: string,
  monday: string,
) {
  const [goals, adults, children] = await Promise.all([
    supabase
      .from("weekly_goals")
      .select(
        "id,adult_id,child_id,title,next_step,status,outcome,lesson,obstacle,help_needed",
      )
      .eq("household_id", householdId)
      .eq("week_start", monday)
      .order("id")
      .returns<GoalRow[]>(),
    supabase
      .from("memberships")
      .select("user_id,display_name,removed_at")
      .eq("household_id", householdId)
      .order("joined_at")
      .returns<
        { user_id: string; display_name: string; removed_at: string | null }[]
      >(),
    readChildProfiles(supabase, householdId),
  ]);
  if (goals.error || adults.error)
    throw new Error("Couldn't load weekly goals.");
  const adultNames = new Map(
    adults.data.map((adult) => [adult.user_id, adult.display_name]),
  );
  const childNames = new Map(
    children.map((child) => [child.id, child.display_name]),
  );
  return {
    goals: goals.data.map((goal) => ({
      ...goal,
      name: goal.adult_id
        ? (adultNames.get(goal.adult_id) ?? "Adult")
        : (childNames.get(goal.child_id ?? "") ?? "Child"),
    })),
    adults: adults.data,
    children,
  };
}

export async function readEditableGoals(
  supabase: RequestSupabase,
  householdId: string,
  userId: string,
  week: ReturnType<typeof jakartaWeek>,
) {
  const { goals, children, adults } = await readGoalsWeek(
    supabase,
    householdId,
    week.monday,
  );
  const editable: GoalPerson[] = [];
  const adult = adults.find(
    (person) => person.user_id === userId && !person.removed_at,
  );
  if (adult) {
    editable.push({
      kind: "adult",
      id: adult.user_id,
      name: adult.display_name,
    });
    for (const child of children) {
      if (child.assigned_to === userId)
        editable.push({
          kind: "child",
          id: child.id,
          name: child.display_name,
        });
    }
  }
  return { week, goals, editable };
}

export async function changeGoal(input: GoalChange) {
  const { supabase } = await requireHousehold(input.householdId);
  if (input.operation === "carry") {
    const { data, error } = await supabase.rpc("carry_weekly_goal", {
      target: input.householdId,
      source_goal: input.goalId,
      revised_step: input.next_step,
    });
    if (!error && data === "created")
      return { success: true, message: "Goal set for next week." };
    if (!error && data === "already_set")
      return {
        success: false,
        message:
          "This person already has a goal for next week. Open that week to edit it.",
      };
    return {
      success: false,
      message:
        "Couldn't carry this goal forward. Check that it's open and assigned to you.",
    };
  }

  const { data, error } = await supabase.rpc("save_weekly_goal", {
    target: input.householdId,
    goal_week: input.week,
    adult: input.person.kind === "adult" ? input.person.id : null,
    child: input.person.kind === "child" ? input.person.id : null,
    goal_title: input.title,
    step: input.next_step,
    goal_state: input.status,
    what_happened: input.outcome,
    what_learned: input.lesson,
    what_blocked: input.obstacle,
    requested_help: input.help_needed,
  });
  return !error && data === true
    ? { success: true, message: "Goal saved." }
    : {
        success: false,
        message: "Couldn't save this goal. Check the assignment and try again.",
      };
}
