import { useState } from "react";
import { weekdays, type MeetingSchedule } from "./meeting-schedule";

export function ScheduleFields({
  schedule,
}: {
  schedule?: MeetingSchedule | null;
}) {
  const [weekday, setWeekday] = useState(schedule?.weekday ?? 0);
  return (
    <>
      <label>
        Weekly meeting day
        <select
          name="meetingDay"
          value={weekday}
          onChange={(event) => setWeekday(Number(event.target.value))}
        >
          <option value={0}>No weekly schedule</option>
          {weekdays.map((weekday, index) => (
            <option value={index + 1} key={weekday}>
              {weekday}
            </option>
          ))}
        </select>
      </label>
      <label>
        Meeting time in Jakarta (optional)
        <input
          type="time"
          name="meetingTime"
          defaultValue={schedule?.time ?? ""}
          step={60}
          disabled={!weekday}
        />
      </label>
      <p>
        Suggested schedule is Monday at 7:00 p.m. Leave the time blank for a
        day-only schedule.
      </p>
    </>
  );
}
