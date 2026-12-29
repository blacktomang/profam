import { Link, useHydrated } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FieldError, FormFeedback } from "../../components/form-feedback";
import { featureStylePrecedence } from "../../feature-styles";
import type { z } from "zod";
import accountFormCss from "./account-form.css?url&no-inline";
import { submitAccount } from "./account-functions";
import {
  passwordRequirements,
  type AccountFeedback,
  type AccountMode,
  type emailProof,
} from "./account-input";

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
  const [newPassword, setNewPassword] = useState("");
  const hydrated = useHydrated();
  const { email, password } = feedback?.fields ?? {};
  const createsPassword = mode === "signup" || mode === "reset";
  const passwordDescription =
    [
      createsPassword && "account-password-checklist",
      password && "account-password-error",
    ]
      .filter(Boolean)
      .join(" ") || undefined;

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
      <link
        rel="stylesheet"
        href={accountFormCss}
        precedence={featureStylePrecedence}
      />
      <div className="entry-heading">
        <h1>{titles[mode]}</h1>
      </div>
      <div className="entry-content">
        <form className="account-form" method="post" onSubmit={submit}>
          {expired && !feedback && (
            <FormFeedback message="This email link could not be used. Sign in or request a fresh link." />
          )}
          {mode !== "reset" && mode !== "verify" && (
            <div className="account-field">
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
            <div className="account-field">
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
                aria-describedby={passwordDescription}
                onChange={
                  createsPassword
                    ? (event) => {
                        setNewPassword(event.currentTarget.value);
                        if (password) {
                          setFeedback(
                            email && feedback
                              ? { ...feedback, fields: { email } }
                              : undefined,
                          );
                        }
                      }
                    : undefined
                }
              />
              <FieldError id="account-password-error" errors={password} />
              {createsPassword && <PasswordStrength value={newPassword} />}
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

function PasswordStrength({ value }: { value: string }) {
  const met = passwordRequirements.map(({ test }) => test(value));
  const metCount = met.filter(Boolean).length;
  let level = value ? 1 : 0;
  if (met[0] && metCount >= 3) level = 2;
  if (metCount === met.length) level = 3;
  const labels = ["", "Weak", "Fair", "Strong"];

  return (
    <div className="account-password-strength" data-level={level}>
      <p role="status" aria-atomic="true">
        {level ? `Password strength: ${labels[level]}` : "Password strength"}
      </p>
      <div className="account-password-bars" aria-hidden="true">
        {[1, 2, 3].map((bar) => (
          <span key={bar} data-filled={bar <= level} />
        ))}
      </div>
      <ul id="account-password-checklist" aria-label="Password requirements">
        {passwordRequirements.map(({ label }, index) => (
          <li key={label} data-met={met[index]}>
            <span
              className="account-password-requirement-icon"
              aria-hidden="true"
            >
              {met[index] ? "✓" : "○"}
            </span>
            <span className="account-password-requirement-state">
              {met[index] ? "Met: " : "Required: "}
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
