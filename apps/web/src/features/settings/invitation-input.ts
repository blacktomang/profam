import { z } from "zod";
import { householdIdInput, personName } from "../household/household-input";

export const invitationToken = z.string().regex(/^[a-f0-9]{64}$/);
export const invitationEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254));
export const acceptance = z.object({
  token: invitationToken,
  name: personName,
});
export const settingsMutation = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("send"),
    householdId: householdIdInput,
    email: invitationEmail,
  }),
  z.object({
    operation: z.enum(["resend", "revoke"]),
    householdId: householdIdInput,
    id: z.uuid(),
  }),
  z.object({
    operation: z.enum(["remove", "hide", "show"]),
    householdId: householdIdInput,
    id: z.uuid(),
  }),
]);

export type SettingsFeedback = { success?: boolean; message: string };
export type SettingsAction = z.input<typeof settingsMutation>;
