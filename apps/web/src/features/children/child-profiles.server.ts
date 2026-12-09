import "@tanstack/react-start/server-only";
import type { RequestSupabase } from "../../server/supabase.server";
import { requireHousehold } from "../../server/household-access.server";
import type { ChildAction } from "./child-profile-input";

type ChildProfile = { id: string; display_name: string; assigned_to: string };

export async function readChildProfiles(
  supabase: RequestSupabase,
  householdId: string,
) {
  const { data, error } = await supabase
    .from("child_profiles")
    .select("id,display_name,assigned_to")
    .eq("household_id", householdId)
    .order("display_name")
    .returns<ChildProfile[]>();
  if (error) throw new Error("Couldn't load child profiles.");
  return data;
}

export async function changeChild(input: ChildAction) {
  const { supabase, membership } = await requireHousehold(input.householdId);
  if (input.operation !== "rename" && membership.role !== "owner") {
    return {
      success: false,
      message: "Only the household owner can set child assignments.",
    };
  }
  const result = await supabase.rpc("manage_child", {
    target: input.householdId,
    child: "id" in input ? input.id : null,
    operation: input.operation,
    child_name: "name" in input ? input.name : null,
    adult: "adult" in input ? input.adult : null,
  });
  if (result.error || result.data !== true) {
    return {
      success: false,
      message:
        "Couldn't save the profile. Check the adult assignment and try again.",
    };
  }
  return {
    success: true,
    message:
      input.operation === "assign"
        ? "Assignment saved."
        : "Child profile saved.",
  };
}
