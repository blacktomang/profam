import { z } from "zod";
import { householdIdInput } from "../household/household-input";
import { calendarDate } from "./jakarta-week";

export const ledgerWeekInput = z.object({
  householdId: householdIdInput,
  week: calendarDate.optional(),
});
const entryFields = {
  kind: z.enum(["income", "expense"]),
  amount: z
    .string()
    .trim()
    .regex(/^[0-9]{1,16}$/, "Enter a positive whole-rupiah amount.")
    .refine(
      (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0,
      "Enter a positive whole-rupiah amount up to 9,007,199,254,740,991.",
    ),
  label: z
    .string()
    .trim()
    .min(1, "Enter a short label.")
    .max(100, "Use at most 100 characters."),
  category: z.string().trim().max(60, "Use at most 60 characters."),
  date: calendarDate,
};
export const ledgerChange = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("add"),
    householdId: householdIdInput,
    requestId: z.uuid(),
    ...entryFields,
  }),
  z.object({
    operation: z.literal("correct"),
    householdId: householdIdInput,
    id: z.uuid(),
    ...entryFields,
  }),
  z.object({
    operation: z.literal("delete"),
    householdId: householdIdInput,
    id: z.uuid(),
  }),
]);

export type LedgerChange = z.infer<typeof ledgerChange>;
export type LedgerField = keyof typeof entryFields;
export type LedgerFeedback = {
  message: string;
  success?: boolean;
  clearDraft?: boolean;
  fields?: Partial<Record<LedgerField, string[]>>;
};
