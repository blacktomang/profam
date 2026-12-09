import "@tanstack/react-start/server-only";
import nodemailer from "nodemailer";
import { appOrigin } from "../../server/supabase.server";

export function invitationMailer() {
  const {
    INVITE_SMTP_HOST: host,
    INVITE_SMTP_PORT,
    INVITE_SMTP_SECURITY: security,
    INVITE_SMTP_USER: user,
    INVITE_SMTP_PASSWORD: pass,
    INVITE_FROM_EMAIL: from,
  } = process.env;
  const port = Number(INVITE_SMTP_PORT);
  if (
    !host ||
    !from ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    Boolean(user) !== Boolean(pass)
  )
    return null;
  if (security !== "tls" && security !== "starttls" && security !== "local")
    return null;
  if (security === "local" && !["localhost", "127.0.0.1", "::1"].includes(host))
    return null;

  const transport = nodemailer.createTransport({
    host,
    port,
    secure: security === "tls",
    requireTLS: security === "starttls",
    ignoreTLS: security === "local",
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });

  return async (to: string, token: string) => {
    const link = new URL("/invite", appOrigin());
    link.searchParams.set("token", token);
    const result = await transport.sendMail({
      from,
      to,
      subject: "Join a household on Profam",
      text: `You have been invited to join a Profam household as an adult. Open the link and sign in with this email address. The link expires after seven days.\n\n${link}`,
    });
    return result.accepted.length > 0;
  };
}
