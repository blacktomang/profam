import { z } from "zod";
import { invitationToken } from "../settings/invitation-input";

export const accountMode = z.enum([
  "signin",
  "signup",
  "forgot",
  "reset",
  "verify",
]);
export type AccountMode = z.infer<typeof accountMode>;

const email = z.string().trim().pipe(z.email("Enter a valid email address."));
const password = z.string().min(8, "Use at least eight characters.").max(128);

export const emailProof = z.object({
  token: z.string().min(1).max(2048),
  kind: z.enum(["signup", "email", "recovery", "code"]),
});

export const credentials = z
  .discriminatedUnion("mode", [
    z.object({
      mode: z.literal("signin"),
      email,
      password: z.string().min(1, "Enter your password.").max(128),
    }),
    z.object({ mode: z.literal("signup"), email, password }),
    z.object({ mode: z.literal("forgot"), email }),
    z.object({
      mode: z.literal("reset"),
      password,
      proof: emailProof.optional(),
    }),
    z.object({ mode: z.literal("verify"), proof: emailProof.optional() }),
  ])
  .and(z.object({ invite: invitationToken.optional() }));

export type AccountFeedback = {
  message: string;
  fields?: Partial<Record<"email" | "password", string[]>>;
  success?: boolean;
  navigate?: boolean;
};
