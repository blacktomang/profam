import { z } from "zod";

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
