import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { formatWeek, jakartaWeek } from "../ledger/jakarta-week";

export function MeetingStart({
  householdId,
  upcoming,
  hasCalendar,
  roomWeek,
}: {
  householdId: string;
  upcoming: string | null;
  hasCalendar: boolean;
  roomWeek: string;
}) {
  return (
    <section className="card meeting-schedule">
      <div>
        <h2>Meeting schedule</h2>
        <p>
          {upcoming
            ? `Next scheduled meeting: ${upcoming}`
            : "No meeting schedule yet."}
        </p>
      </div>
      <div className="links meeting-schedule-actions">
        <Link
          to="/family/$householdId/meeting-room"
          params={{ householdId }}
          search={{ week: roomWeek }}
          className="button"
          aria-describedby="meeting-start-week"
        >
          Start weekly meeting
          <ArrowRightIcon aria-hidden size={18} />
        </Link>
        {hasCalendar && (
          <a href={`/family/${householdId}/meeting/calendar.ics`}>
            Add to calendar
          </a>
        )}
      </div>
      <p className="meeting-schedule-note" id="meeting-start-week">
        Review {formatWeek(jakartaWeek(roomWeek))} in the meeting room.
      </p>
      {hasCalendar && (
        <p className="meeting-schedule-note">
          If the schedule changes, replace the event in your calendar.
        </p>
      )}
    </section>
  );
}
