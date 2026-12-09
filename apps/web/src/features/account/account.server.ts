import "@tanstack/react-start/server-only";
import type { z } from "zod";
import {
  appOrigin,
  hasSupabaseConfig,
  requestSupabase,
} from "../../server/supabase.server";
import { verifiedAdult } from "../../server/household-access.server";
import type { AccountFeedback, credentials } from "./account-input";
import {
  clearRecovery,
  hasRecoveryConfig,
  hasRecoveryProof,
} from "./recovery.server";

export async function updateAccount(
  data: z.infer<typeof credentials>,
): Promise<AccountFeedback> {
  if (!hasSupabaseConfig()) return { message: "Sign-in is not configured." };
  const supabase = requestSupabase();
  const callback = new URL("/auth/callback", appOrigin());
  if (data.invite) callback.searchParams.set("invite", data.invite);

  switch (data.mode) {
    case "signup": {
      const { error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: { emailRedirectTo: callback.toString() },
      });
      if (error)
        return { message: "Couldn't create the account. Try again shortly." };
      return {
        message: "Check your email for a verification link.",
        success: true,
      };
    }
    case "signin": {
      const { data: session, error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      if (error?.code === "email_not_confirmed")
        return { message: "Verify your email before signing in." };
      if (error || !session.user?.email_confirmed_at)
        return { message: "Couldn't sign in. Check your email and password." };
      return { message: "Signed in.", success: true, navigate: true };
    }
    case "forgot": {
      if (!hasRecoveryConfig())
        return { message: "Password recovery is not configured." };
      const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
        redirectTo: callback.toString(),
      });
      if (error && error.status !== 429)
        return { message: "Couldn't request a reset link. Try again shortly." };
      return {
        message:
          "If that email has an account, a password reset link is on its way.",
        success: true,
      };
    }
    case "reset": {
      if (
        !(await verifiedAdult(supabase)) ||
        !(await hasRecoveryProof(supabase))
      )
        return { message: "Request a fresh password reset link." };
      const { error } = await supabase.auth.updateUser({
        password: data.password,
      });
      if (error)
        return {
          message:
            "Couldn't save the password. Try a different password or request a fresh link.",
        };
      clearRecovery();
      return { message: "Password saved.", success: true, navigate: true };
    }
  }
}
