import { z } from "zod";
import { householdIdInput } from "../household/household-input";
import { calendarDate, jakartaWeek } from "../ledger/jakarta-week";

export const goalStatus = z.enum(["planned", "in_progress", "done"]);
export const goalStatusLabel = {
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
};
export const goalNoteFields = [
  ["outcome", "What happened"],
  ["lesson", "What we learned"],
  ["obstacle", "What got in the way"],
  ["help_needed", "Help needed"],
] as const;

const monday = calendarDate.refine((day) => jakartaWeek(day).monday === day);
const note = z.string().trim().max(250);

export const goalChange = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("save"),
    householdId: householdIdInput,
    week: monday,
    person: z.object({ kind: z.enum(["adult", "child"]), id: z.uuid() }),
    title: z.string().trim().min(1).max(100),
    next_step: note,
    status: goalStatus,
    outcome: note,
    lesson: note,
    obstacle: note,
    help_needed: note,
  }),
  z.object({
    operation: z.literal("carry"),
    householdId: householdIdInput,
    goalId: z.uuid(),
    next_step: note.min(1),
  }),
]);

export type GoalChange = z.infer<typeof goalChange>;
