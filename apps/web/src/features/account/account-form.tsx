import { Link, useHydrated } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FieldError, FormFeedback } from "../../components/form-feedback";
import type { z } from "zod";
import type { emailProof } from "./account-input";
import { submitAccount } from "./account-functions";
import type { AccountFeedback, AccountMode } from "./account-input";

const titles: Record<AccountMode, string> = {
  signin: "Sign in",
  signup: "Create an account",
  forgot: "Get a password reset link",
  verify: "Verify email",
  reset: "Set a new password",
};

export function AccountForm({
  mode,
  expired,
  proof,
  invite,
}: {
  mode: AccountMode;
  expired: boolean;
  proof?: z.infer<typeof emailProof>;
  invite?: string;
}) {
  const [feedback, setFeedback] = useState<AccountFeedback>();
  const [pending, setPending] = useState(false);
  const hydrated = useHydrated();
  const { email, password } = feedback?.fields ?? {};

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    try {
      const result = await submitAccount({
        data: {
          mode,
          proof,
          invite,
          email: form.get("email"),
          password: form.get("password"),
        },
      });
      setFeedback(result);
      if (result.success && (mode === "verify" || mode === "reset"))
        window.location.replace(
          "/account?completed=" +
            mode +
            (invite ? "&invite=" + encodeURIComponent(invite) : ""),
        );
      if (result.navigate)
        window.location.assign(
          invite ? `/invite?token=${encodeURIComponent(invite)}` : "/",
        );
    } catch {
      setFeedback({ message: "Couldn't complete the request. Try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="entry-layout">
      <div className="entry-heading">
        <h1>{titles[mode]}</h1>
      </div>
      <div className="entry-content">
        {expired && (
          <FormFeedback message="This email link could not be used. Sign in or request a fresh link." />
        )}
        <form method="post" onSubmit={submit}>
          {mode !== "reset" && mode !== "verify" && (
            <div>
              <label htmlFor="account-email">Email</label>
              <input
                id="account-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={Boolean(email)}
                aria-describedby={email ? "account-email-error" : undefined}
              />
              <FieldError id="account-email-error" errors={email} />
            </div>
          )}
          {mode !== "forgot" && mode !== "verify" && (
            <div>
              <label htmlFor="account-password">Password</label>
              <input
                id="account-password"
                name="password"
                type="password"
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
                aria-invalid={Boolean(password)}
                aria-describedby={
                  password ? "account-password-error" : undefined
                }
              />
              <FieldError id="account-password-error" errors={password} />
            </div>
          )}
          {feedback && <FormFeedback {...feedback} />}
          <button disabled={!hydrated || pending}>
            {pending ? "Submitting…" : titles[mode]}
          </button>
        </form>
        <div className="links">
          {mode === "signin" ? (
            <>
              <Link to="/account" search={{ mode: "signup", invite }}>
                Create an account
              </Link>
              <Link to="/account" search={{ mode: "forgot", invite }}>
                Forgot password?
              </Link>
            </>
          ) : (
            <Link to="/account" search={{ invite }}>
              Back to sign in
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
