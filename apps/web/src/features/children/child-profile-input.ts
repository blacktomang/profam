import { z } from "zod";
import { householdIdInput, personName } from "../household/household-input";

export const childMutation = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("add"),
    householdId: householdIdInput,
    name: personName,
    adult: z.uuid(),
  }),
  z.object({
    operation: z.literal("rename"),
    householdId: householdIdInput,
    id: z.uuid(),
    name: personName,
  }),
  z.object({
    operation: z.literal("assign"),
    householdId: householdIdInput,
    id: z.uuid(),
    adult: z.uuid(),
  }),
]);

export type ChildAction = z.input<typeof childMutation>;
