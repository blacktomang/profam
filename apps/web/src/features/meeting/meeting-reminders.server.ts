import "@tanstack/react-start/server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { dayjs, formatJakartaTimestamp, jakartaTimeZone } from "../../dates";
import { profamEmail } from "../../server/profam-email.server";
import { appOrigin } from "../../server/supabase.server";
import { transactionalMailer } from "../../server/transactional-mail.server";
import { meetingCalendar } from "./meeting-schedule";

const claims = z.array(z.object({ id: z.uuid(), attempt: z.number().int() }));
const candidate = z.object({
  household_id: z.uuid(),
  meeting_at: z.iso.datetime({ offset: true }),
  email: z.email(),
  kind: z.enum(["reminder", "calendar-request", "calendar-cancel"]),
  revision: z.number().int().nonnegative(),
});

type DeliveryResult = "sent" | "retry" | "uncertain" | "skipped";

function authorized(request: Request, secret: string | undefined) {
  if (!secret) return false;
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(
    hash(request.headers.get("authorization") ?? ""),
    hash(`Bearer ${secret}`),
  );
}

function smtpFailure(error: unknown): DeliveryResult {
  if (typeof error !== "object" || error === null) return "uncertain";
  if ("responseCode" in error && typeof error.responseCode === "number") {
    if (error.responseCode >= 400 && error.responseCode < 500) return "retry";
    if (error.responseCode >= 500 && error.responseCode < 600) return "skipped";
  }
  // A timeout after DATA can be ambiguous. Only retry when the server could not accept the message.
  return "command" in error && error.command === "CONN" ? "retry" : "uncertain";
}

export async function dispatchMeetingReminders(request: Request) {
  const {
    CRON_SECRET,
    MEETING_REMINDERS_ENABLED,
    SUPABASE_URL,
    MEETING_REMINDER_SERVICE_ROLE_KEY,
  } = process.env;
  if (
    MEETING_REMINDERS_ENABLED !== "true" ||
    !authorized(request, CRON_SECRET)
  ) {
    return new Response(null, { status: 404 });
  }
  const send = transactionalMailer();
  const sender = z.email().safeParse(process.env.INVITE_FROM_EMAIL);
  if (
    !send ||
    !sender.success ||
    !SUPABASE_URL ||
    !MEETING_REMINDER_SERVICE_ROLE_KEY ||
    !process.env.APP_ORIGIN
  ) {
    return new Response("Meeting email delivery unavailable.", { status: 503 });
  }
  const supabase = createClient(
    SUPABASE_URL,
    MEETING_REMINDER_SERVICE_ROLE_KEY,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
  const claimResponse = await supabase.rpc("claim_meeting_reminders");
  const batch = claims.safeParse(claimResponse.data);
  if (claimResponse.error || !batch.success)
    return new Response("Meeting email delivery unavailable.", { status: 503 });

  const results = await Promise.all(
    batch.data.map(async ({ id, attempt }) => {
      const key = { delivery_id: id, claim_attempt: attempt };
      const check = await supabase
        .rpc("check_meeting_reminder", key)
        .maybeSingle();
      const due = candidate.safeParse(check.data);
      let result: DeliveryResult;
      if (check.error) result = "retry";
      else if (!due.success) result = check.data === null ? "skipped" : "retry";
      else {
        const { household_id, meeting_at, email, kind, revision } = due.data;
        const link = new URL(`/family/${household_id}/meeting`, appOrigin());
        const time = dayjs.utc(meeting_at).tz(jakartaTimeZone).format("h:mm A");
        try {
          const cancelled = kind === "calendar-cancel";
          const reminder = kind === "reminder";
          const method = cancelled ? "CANCEL" : "REQUEST";
          const subject = reminder
            ? "Profam weekly meeting starts soon"
            : cancelled
              ? "Profam weekly meeting cancelled"
              : "Profam weekly meeting invitation";
          const body = reminder
            ? `Your weekly meeting starts within the hour, at ${time} Jakarta time on ${formatJakartaTimestamp(meeting_at)}.`
            : cancelled
              ? "The recurring Profam meeting schedule was cleared."
              : `Your weekly meeting is on ${formatJakartaTimestamp(meeting_at)} at ${time} Jakarta time.`;
          const action = "Open Profam";
          const sent = await send({
            to: email,
            subject,
            text: `${body}\n\n${action}: ${link}`,
            html: profamEmail({ title: subject, body, action, link }),
            ...(reminder
              ? {}
              : {
                  icalEvent: {
                    method,
                    content: meetingCalendar(
                      dayjs.utc(meeting_at),
                      household_id,
                      link.href,
                      dayjs(),
                      {
                        method,
                        sender: sender.data,
                        recipient: email,
                        sequence: revision,
                      },
                    ),
                  },
                }),
          });
          result = sent ? "sent" : "skipped";
        } catch (error) {
          result = smtpFailure(error);
        }
      }
      const finish = await supabase.rpc("finish_meeting_reminder", {
        ...key,
        result,
      });
      return finish.error ? "recordingFailed" : result;
    }),
  );
  return Response.json(
    {
      claimed: results.length,
      sent: results.filter((result) => result === "sent").length,
      retry: results.filter((result) => result === "retry").length,
      uncertain: results.filter(
        (result) => result === "uncertain" || result === "recordingFailed",
      ).length,
    },
    {
      status: results.includes("recordingFailed") ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
