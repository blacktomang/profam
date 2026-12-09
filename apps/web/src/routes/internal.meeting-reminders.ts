import { createFileRoute } from "@tanstack/react-router";
import { dispatchMeetingReminders } from "../features/meeting/meeting-reminders.server";

export const Route = createFileRoute("/internal/meeting-reminders")({
  server: {
    handlers: { GET: ({ request }) => dispatchMeetingReminders(request) },
  },
});
