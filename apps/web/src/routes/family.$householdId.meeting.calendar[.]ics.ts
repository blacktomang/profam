import { createFileRoute } from "@tanstack/react-router";
import { householdIdInput } from "../features/household/household-input";
import {
  meetingCalendar,
  nextMeeting,
} from "../features/meeting/meeting-schedule";
import { readMeetingSchedule } from "../features/meeting/meeting-schedule.server";
import { requireHousehold } from "../server/household-access.server";
import { appOrigin } from "../server/supabase.server";

export const Route = createFileRoute(
  "/family/$householdId/meeting/calendar.ics",
)({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = householdIdInput.safeParse(params.householdId);
        if (!id.success) return new Response(null, { status: 404 });
        const { supabase } = await requireHousehold(id.data);
        const schedule = await readMeetingSchedule(supabase, id.data);
        const instant = schedule && nextMeeting(schedule)?.instant;
        if (!instant) return new Response(null, { status: 404 });
        const link = new URL(`/family/${id.data}/meeting`, appOrigin()).href;
        return new Response(meetingCalendar(instant, id.data, link), {
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="profam-weekly-meeting.ics"',
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
