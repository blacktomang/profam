import { z } from "zod";
import { dayjs, formatCalendarLabel, jakartaTimeZone } from "../../dates";
import { jakartaToday, jakartaWeek, shiftDate } from "../ledger/jakarta-week";

export const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const meetingScheduleInput = z.object({
  weekday: z.number().int().min(1).max(7),
  time: z.union([
    z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time."),
    z.literal(""),
  ]),
});
export type MeetingSchedule = z.infer<typeof meetingScheduleInput>;

export function latestCompletedWeek(now = dayjs()) {
  return jakartaWeek(jakartaToday(now)).previous;
}

export function nextMeeting(schedule: MeetingSchedule, now = dayjs()) {
  const today = now.tz(jakartaTimeZone);
  const day = today.format("YYYY-MM-DD");
  const offset = (schedule.weekday - today.isoWeekday() + 7) % 7;
  const date = shiftDate(day, offset);
  if (!date) return undefined;
  const at = (date: string) =>
    dayjs.tz(`${date}T${schedule.time || "00:00"}:00`, jakartaTimeZone);
  const next =
    schedule.time && at(date).isBefore(now) ? shiftDate(date, 7) : date;
  if (!next) return undefined;
  const occurrence = at(next);
  return {
    date: next,
    instant: schedule.time ? occurrence : null,
    label: `${weekdays[schedule.weekday - 1]}, ${formatCalendarLabel(occurrence)}${schedule.time ? ` at ${occurrence.format("h:mm A")} Jakarta time` : ""}`,
  };
}
