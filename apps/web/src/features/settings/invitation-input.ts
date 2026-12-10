import { z } from "zod";
import { householdIdInput, personName } from "../household/household-input";

export const invitationToken = z.string().regex(/^[a-f0-9]{64}$/);
export const invitationEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(
    /^[a-z0-9_+'-]+([.][a-z0-9_+'-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$/,
    "Enter one valid email address.",
  )
  .refine(
    (value) => value.split("@")[0].length <= 64,
    "Enter one valid email address.",
  );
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
