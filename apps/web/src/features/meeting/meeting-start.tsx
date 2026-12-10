import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { startMeeting } from "./meeting-functions";

export function MeetingStart({
  householdId,
  upcoming,
  hasCalendar,
}: {
  householdId: string;
  upcoming: string | null;
  hasCalendar: boolean;
}) {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    setPending(true);
    setFailed(false);
    try {
      const week = await startMeeting({ data: householdId });
      if (!week) throw new Error("No completed week.");
      await navigate({
        to: "/family/$householdId/meeting",
        params: { householdId },
        search: { week },
      });
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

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
      {failed && (
        <div className="meeting-schedule-note">
          <FormFeedback message="Couldn't open the last completed week. Try again." />
        </div>
      )}
      <div className="links meeting-schedule-actions">
        <button type="button" disabled={pending} onClick={start}>
          Start weekly meeting
        </button>
        {hasCalendar && (
          <a href={`/family/${householdId}/meeting/calendar.ics`}>
            Add to calendar
          </a>
        )}
      </div>
      {hasCalendar && (
        <p className="meeting-schedule-note">
          If the schedule changes, replace the event in your calendar.
        </p>
      )}
    </section>
  );
}
