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

export function requestSupabase() {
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
        return Object.entries(getCookies()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookies) {
        for (const { name, value, options } of cookies)
          setCookie(name, value, options);
      },
    },
  });
}

export type RequestSupabase = ReturnType<typeof requestSupabase>;
