import "@tanstack/react-start/server-only";
import { notFound, redirect } from "@tanstack/react-router";
import { requestSupabase, type RequestSupabase } from "./supabase.server";

export async function verifiedAdult(supabase: RequestSupabase) {
  const { data, error } = await supabase.auth.getUser();
  if (error && [429, 500, 502, 503, 504].includes(error.status ?? 0)) {
    throw new Error(
      "Sign-in is temporarily unavailable. Try again in a moment.",
    );
  }
  return data.user?.email_confirmed_at ? data.user : null;
}

export async function requireAdult() {
  const supabase = requestSupabase();
  const user = await verifiedAdult(supabase);
  if (!user) throw redirect({ to: "/account" });
  return { supabase, user };
}

export async function requireHousehold(householdId: string) {
  const { supabase, user } = await requireAdult();
  const { data: membership, error } = await supabase
    .from("memberships")
    .select("role, display_name")
    .eq("household_id", householdId)
    .eq("user_id", user.id)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw new Error("Couldn't check access to this household.");
  if (!membership) throw notFound();
  return { supabase, user, membership };
}
