import { z } from "zod";
import { householdIdInput } from "../household/household-input";
import { calendarDate, jakartaWeek } from "../ledger/jakarta-week";

const monday = calendarDate.refine((day) => jakartaWeek(day).monday === day);
const total = z.string().regex(/^\d{1,80}$/);

export const meetingChange = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("recap"),
    householdId: householdIdInput,
    week: monday,
    summary: z.string().trim().min(1).max(800),
    income: total,
    expenses: total,
    actions: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(180),
          adult: z.uuid(),
        }),
      )
      .max(3),
  }),
  z.object({
    operation: z.literal("complete"),
    householdId: householdIdInput,
    actionId: z.uuid(),
  }),
]);

export type MeetingChange = z.infer<typeof meetingChange>;
export type MeetingFeedback = {
  success: boolean;
  message: string;
  refresh?: boolean;
  openSaved?: boolean;
};
