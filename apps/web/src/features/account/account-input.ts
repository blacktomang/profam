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

export const passwordRequirements = [
  {
    label: "At least 8 characters",
    message: "Use at least eight characters.",
    test: (value: string) => [...value].length >= 8,
  },
  {
    label: "Uppercase letter",
    message: "Add an uppercase letter.",
    test: (value: string) => /\p{Lu}/u.test(value),
  },
  {
    label: "Lowercase letter",
    message: "Add a lowercase letter.",
    test: (value: string) => /\p{Ll}/u.test(value),
  },
  {
    label: "Number",
    message: "Add a number.",
    test: (value: string) => /\p{Nd}/u.test(value),
  },
  {
    label: "Special character",
    message: "Add a special character, such as ! or #.",
    test: (value: string) => /[\p{P}\p{S}]/u.test(value),
  },
];

const password = z
  .string()
  .max(128)
  .superRefine((value, ctx) => {
    for (const { message, test } of passwordRequirements) {
      if (!test(value)) ctx.addIssue({ code: "custom", message });
    }
  });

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
