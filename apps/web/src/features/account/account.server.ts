import "@tanstack/react-start/server-only";
import type { z } from "zod";
import {
  appOrigin,
  clearBrowserSession,
  hasSupabaseConfig,
  requestSupabase,
} from "../../server/supabase.server";
import type { AccountFeedback, credentials } from "./account-input";
export async function updateAccount(
  data: z.infer<typeof credentials>,
): Promise<AccountFeedback> {
  if (!hasSupabaseConfig()) return { message: "Sign-in is not configured." };
  const supabase = requestSupabase(
    data.mode === "signin" ? "session" : "email-link",
  );
  const callback = new URL("/auth/callback", appOrigin());
  callback.searchParams.set(
    "flow",
    data.mode === "forgot" ? "recovery" : "signup",
  );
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
    case "verify":
    case "reset": {
      const reset = data.mode === "reset";
      const invalid = {
        message: reset
          ? "Request a fresh password reset link."
          : "Request a fresh verification link.",
      };
      if (!data.proof) return invalid;
      const { kind, token } = data.proof;
      if (kind === "code") {
        const result = await supabase.auth.exchangeCodeForSession(token);
        if (
          result.error ||
          !result.data.session ||
          ("redirectType" in result.data &&
            result.data.redirectType === "recovery") !== reset
        )
          return invalid;
      } else {
        if ((kind === "recovery") !== reset) return invalid;
        const result = await supabase.auth.verifyOtp({
          token_hash: token,
          type: kind,
        });
        if (result.error || !result.data.session) return invalid;
      }
      if (data.mode === "reset") {
        const { error } = await supabase.auth.updateUser({
          password: data.password,
        });
        if (error)
          return {
            message:
              "Couldn't update the password. Request a fresh reset link and try again.",
          };
      }
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      await clearBrowserSession();
      return {
        message: reset ? "Password updated" : "Email verified",
        success: true,
      };
    }
  }
}
