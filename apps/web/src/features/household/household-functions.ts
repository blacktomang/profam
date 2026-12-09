import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { householdIdInput, newHousehold } from "./household-input";
import {
  requireAdult,
  requireHousehold,
  verifiedAdult,
} from "../../server/household-access.server";
import {
  hasSupabaseConfig,
  requestSupabase,
} from "../../server/supabase.server";

export const loadHome = createServerFn().handler(async () => {
  if (!hasSupabaseConfig())
    return { configured: false, signedIn: false, households: [] };
  const supabase = requestSupabase();
  const user = await verifiedAdult(supabase);
  if (!user) return { configured: true, signedIn: false, households: [] };

  const { data, error } = await supabase
    .from("memberships")
    .select("households!inner(id, name)")
    .eq("user_id", user.id)
    .is("removed_at", null)
    .returns<{ households: { id: string; name: string } }[]>();
  if (error) throw new Error("Couldn't load your household.");
  return {
    configured: true,
    signedIn: true,
    households: data.map(({ households }) => households),
  };
});

export const createHousehold = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const parsed = newHousehold.safeParse(data);
    if (!parsed.success)
      return {
        message: "Check the highlighted fields.",
        fields: parsed.error.flatten().fieldErrors,
      };
    const { supabase } = await requireAdult();
    const { data: id, error } = await supabase.rpc("create_household", {
      household_name: parsed.data.name,
      owner_name: parsed.data.ownerName,
    });
    if (error || typeof id !== "string")
      return {
        message: "Couldn't create the household. Return home and try again.",
      };
    return { id };
  });

export const loadHousehold = createServerFn()
  .validator((data: unknown) => {
    const id = householdIdInput.safeParse(data);
    if (!id.success) throw notFound();
    return id.data;
  })
  .handler(async ({ data: id }) => {
    const { supabase, membership } = await requireHousehold(id);
    const { data, error } = await supabase
      .from("households")
      .select("id, name")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error("Couldn't load this household.");
    if (!data) throw notFound();
    return {
      id: String(data.id),
      name: String(data.name),
      role: String(membership.role),
    };
  });
