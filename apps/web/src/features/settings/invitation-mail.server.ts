import "@tanstack/react-start/server-only";
import { createClient } from "@supabase/supabase-js";
import { profamEmail } from "../../server/profam-email.server";
import { appOrigin } from "../../server/supabase.server";
import { transactionalMailer } from "../../server/transactional-mail.server";

import { invitationEmail } from "./invitation-input";

export function invitationMailer() {
  const send = transactionalMailer();
  const key = process.env.INVITATION_DELIVERY_SERVICE_ROLE_KEY;
  const url = process.env.SUPABASE_URL;
  if (!send || !key || !url) return null;
  return async (to: string, token: string) => {
    const recipient = invitationEmail.safeParse(to);
    if (!recipient.success) return "rejected";
    const link = new URL("/invite", appOrigin());
    link.searchParams.set("token", token);
    const subject = "Join a household on Profam";
    const body =
      "You have been invited to join a Profam household as an adult. Open the link and sign in with this email address. The link expires after seven days.";
    try {
      const accepted = await send({
        to: recipient.data,
        subject,
        text: `${body}\n\n${link}`,
        html: profamEmail({
          title: subject,
          body,
          action: "Open invitation",
          link,
        }),
      });
      return accepted ? "sent" : "rejected";
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        (("responseCode" in error &&
          typeof error.responseCode === "number" &&
          error.responseCode >= 400 &&
          error.responseCode < 600) ||
          ("command" in error && error.command === "CONN"))
      )
        return "rejected";
      return "uncertain";
    }
  };
}

export async function recordRejectedInvitation(
  householdId: string,
  receipt: string,
) {
  const client = createClient(
    process.env.SUPABASE_URL!,
    process.env.INVITATION_DELIVERY_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const { data, error } = await client.rpc("fail_invitation_delivery", {
    target: householdId,
    receipt,
  });
  return !error && typeof data === "string" ? data : null;
}
