import "@tanstack/react-start/server-only";
import { createServerClient } from "@supabase/ssr";
import {
  getCookies,
  setCookie,
  setResponseHeader,
} from "@tanstack/react-start/server";

export function hasSupabaseConfig() {
  return Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.APP_ORIGIN,
  );
}

export function appOrigin() {
  const origin = process.env.APP_ORIGIN;
  if (!origin) throw new Error("The app origin is not configured.");
  return new URL(origin).origin;
}

export function requestSupabase(
  cookieMode: "session" | "email-link" | "clear" = "session",
) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Supabase is not configured.");
  }
  setResponseHeader("cache-control", "private, no-store");
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: {
      path: "/",
      httpOnly: true,
      secure: new URL(appOrigin()).protocol === "https:",
      sameSite: "lax",
    },
    cookies: {
      getAll() {
        return Object.entries(getCookies())
          .filter(
            ([name]) =>
              cookieMode !== "email-link" || name.endsWith("-code-verifier"),
          )
          .map(([name, value]) => ({
            name,
            value,
          }));
      },
      setAll(cookies) {
        for (const { name, value, options } of cookies.filter(
          (cookie) =>
            cookieMode === "session" ||
            (cookieMode === "email-link" &&
              cookie.name.endsWith("-code-verifier")),
        ))
          setCookie(name, value, options);
      },
    },
  });
}

export type RequestSupabase = ReturnType<typeof requestSupabase>;

export async function clearBrowserSession() {
  const key =
    "sb-" +
    new URL(process.env.SUPABASE_URL!).hostname.split(".")[0] +
    "-auth-token";
  try {
    await requestSupabase("clear").auth.signOut({ scope: "local" });
  } catch {
    // Local cookie removal below also applies when Auth is unavailable.
  } finally {
    for (const name of Object.keys(getCookies())) {
      if (
        name === key ||
        name.startsWith(key + ".") ||
        name === key + "-code-verifier" ||
        name === "profam-recovery"
      )
        setCookie(name, "", {
          path: "/",
          maxAge: 0,
          httpOnly: true,
          sameSite: "lax",
          secure: new URL(appOrigin()).protocol === "https:",
        });
    }
  }
}
