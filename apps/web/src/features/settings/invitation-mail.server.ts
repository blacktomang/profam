import "@tanstack/react-start/server-only";
import { appOrigin } from "../../server/supabase.server";
import { transactionalMailer } from "../../server/transactional-mail.server";

export function invitationMailer() {
  const send = transactionalMailer();
  if (!send) return null;
  return async (to: string, token: string) => {
    const link = new URL("/invite", appOrigin());
    link.searchParams.set("token", token);
    return send({
      to,
      subject: "Join a household on Profam",
      text: `You have been invited to join a Profam household as an adult. Open the link and sign in with this email address. The link expires after seven days.\n\n${link}`,
    });
  };
}
