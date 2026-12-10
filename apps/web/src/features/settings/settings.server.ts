import "@tanstack/react-start/server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { z } from "zod";
import { dayjs, formatInvitationDeadline } from "../../dates";
import {
  requireAdult,
  requireHousehold,
} from "../../server/household-access.server";
import {
  hasSupabaseConfig,
  requestSupabase,
} from "../../server/supabase.server";
import { verifiedAdult } from "../../server/household-access.server";
import { readMeetingSchedule } from "../meeting/meeting-schedule.server";
import { readChildProfiles } from "../children/child-profiles.server";
import {
  invitationMailer,
  recordRejectedInvitation,
} from "./invitation-mail.server";
import type {
  acceptance,
  settingsMutation,
  SettingsFeedback,
} from "./invitation-input";

export type AdultMember = {
  user_id: string;
  display_name: string;
  role: "owner" | "adult";
  removed_at: string | null;
  hidden_from_new_work: boolean;
};

type Invitation = {
  id: string;
  email: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  failed_at: string | null;
};

export async function readSettings(householdId: string) {
  const { supabase, user, membership } = await requireHousehold(householdId);
  const isOwner = membership.role === "owner";
  const [members, invites, children, schedule] = await Promise.all([
    supabase
      .from("memberships")
      .select("user_id,display_name,role,removed_at,hidden_from_new_work")
      .eq("household_id", householdId)
      .order("joined_at")
      .returns<AdultMember[]>(),
    isOwner
      ? supabase
          .from("invitations")
          .select("id,email,expires_at,accepted_at,revoked_at,failed_at")
          .eq("household_id", householdId)
          .order("created_at", { ascending: false })
          .returns<Invitation[]>()
      : Promise.resolve({ data: [], error: null }),
    readChildProfiles(supabase, householdId),
    readMeetingSchedule(supabase, householdId),
  ]);
  if (members.error || invites.error)
    throw new Error("Couldn't load family settings.");
  const now = dayjs.utc();
  return {
    isOwner,
    schedule,
    currentUserId: user.id,
    children,
    members: members.data,
    invitations: invites.data.map((invite) => ({
      id: invite.id,
      email: invite.email,
      expiresAt: invite.expires_at,
      status: invite.accepted_at
        ? ("Accepted" as const)
        : invite.failed_at
          ? ("Delivery failed" as const)
          : invite.revoked_at
            ? ("Canceled" as const)
            : dayjs.utc(invite.expires_at).diff(now) <= 0
              ? ("Expired" as const)
              : ("Pending" as const),
    })),
  };
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function changeSettings(
  data: z.infer<typeof settingsMutation>,
): Promise<SettingsFeedback> {
  const { supabase, membership } = await requireHousehold(data.householdId);
  if (membership.role !== "owner")
    return { message: "Only the household owner can make this change." };

  if (data.operation === "send" || data.operation === "resend") {
    const deliver = invitationMailer();
    if (!deliver)
      return {
        message:
          "Invitation email is not configured. Ask the household owner to check the mail settings.",
      };
    const token = randomBytes(32).toString("hex");
    const receipt = randomUUID();
    const { data: result, error } = await supabase
      .rpc("issue_invitation", {
        target: data.householdId,
        address: data.operation === "send" ? data.email : null,
        digest: digest(token),
        receipt,
        replacement: data.operation === "resend" ? data.id : null,
      })
      .single<{ status: string; email: string; deadline: string }>();
    if (error || !result)
      return {
        message:
          "Couldn't create the invitation. Refresh family settings and try again.",
      };
    if (result.status === "member")
      return { message: "Already a member of this household." };
    if (result.status === "quota" || result.status === "cooldown") {
      const reason =
        result.status === "quota"
          ? "Household invitation limit reached."
          : "Invitation cooldown is active.";
      return {
        message:
          reason +
          " You can send again at " +
          formatInvitationDeadline(result.deadline) +
          ".",
      };
    }
    if (result.status !== "issued")
      return { message: "Enter one valid email address." };
    const outcome = await deliver(result.email, token);
    if (outcome === "sent")
      return { success: true, message: "Invitation sent." };
    if (outcome === "rejected") {
      const retryAt = await recordRejectedInvitation(data.householdId, receipt);
      if (retryAt)
        return {
          message:
            "Delivery failed. Retry at " +
            formatInvitationDeadline(retryAt) +
            ".",
        };
    }
    return {
      message:
        "Delivery could not be confirmed. Check the recipient’s inbox. You can send again at " +
        formatInvitationDeadline(result.deadline) +
        ".",
    };
  }

  const response =
    data.operation === "revoke"
      ? await supabase.rpc("revoke_invitation", {
          target: data.householdId,
          invitation_id: data.id,
        })
      : await supabase.rpc("manage_adult", {
          target: data.householdId,
          person: data.id,
          operation: data.operation,
        });
  if (!response.error && response.data === "already_joined")
    return {
      message: "Already joined. Use Remove adult to remove this member.",
    };
  if (
    response.error ||
    (response.data !== true && response.data !== "canceled")
  )
    return {
      message:
        "Couldn't save this change. Refresh family settings and try again.",
    };
  const messages = {
    revoke: "Invitation canceled.",
    remove: "Adult removed. Their shared history is still available.",
    hide: "Departed adult hidden from new goals and assignments.",
    show: "Departed adult shown in family settings.",
  };
  return { success: true, message: messages[data.operation] };
}

export async function invitationSession() {
  if (!hasSupabaseConfig()) return { signedIn: false };
  const user = await verifiedAdult(requestSupabase());
  return { signedIn: Boolean(user) };
}

export async function joinHousehold(input: z.infer<typeof acceptance>) {
  const { supabase } = await requireAdult();
  const { data: id, error } = await supabase.rpc("accept_invitation", {
    digest: digest(input.token),
    member_name: input.name,
  });
  if (error || typeof id !== "string") {
    return {
      message:
        "This invitation couldn't be accepted. Sign in with the invited email address, or ask the owner for a fresh link.",
    };
  }
  return { id };
}
