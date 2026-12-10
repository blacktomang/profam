import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { saveMeetingSchedule } from "./meeting-schedule-functions";
import { weekdays, type MeetingSchedule } from "./meeting-schedule";
import { ScheduleFields } from "./schedule-fields";

export function ScheduleSettings({
  householdId,
  schedule,
  isOwner,
}: {
  householdId: string;
  schedule: MeetingSchedule | null;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  }>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    try {
      const result = await saveMeetingSchedule({
        data: {
          householdId,
          schedule: {
            weekday: Number(values.get("meetingDay")),
            time: values.get("meetingTime") ?? "",
          },
        },
      });
      setFeedback(result);
      if (result.success) await router.invalidate();
    } catch {
      setFeedback({
        success: false,
        message: "Couldn't save the meeting schedule. Try again.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card panel-tint">
      <h2>Weekly meeting schedule</h2>
      {schedule ? (
        <p>
          {weekdays[schedule.weekday - 1]}
          {schedule.time && ` at ${schedule.time} Jakarta time`}
        </p>
      ) : (
        <p>No meeting schedule yet.</p>
      )}
      {isOwner && (
        <form onSubmit={save}>
          <ScheduleFields
            key={`${schedule?.weekday}/${schedule?.time}`}
            schedule={schedule}
          />
          {feedback && <FormFeedback {...feedback} />}
          <button disabled={pending}>
            {pending ? "Saving…" : "Save meeting schedule"}
          </button>
        </form>
      )}
    </section>
  );
}
