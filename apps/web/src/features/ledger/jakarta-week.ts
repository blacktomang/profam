import { z } from "zod";
import { dayjs, formatCalendarLabel, jakartaTimeZone } from "../../dates";
import { householdIdInput } from "../household/household-input";

const calendarFormat = "YYYY-MM-DD";

function parseCalendarDate(day: string) {
  // Parse the full UTC ISO value so four-digit years below 0100 are preserved.
  return dayjs.utc(`${day}T00:00:00.000Z`);
}

export const calendarDate = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !value.startsWith("0000") &&
      parseCalendarDate(value).format(calendarFormat) === value,
    "Choose a valid date.",
  );

export const householdWeekInput = z.object({
  householdId: householdIdInput,
  week: calendarDate.optional(),
});

export function jakartaToday(now = dayjs()) {
  return now.tz(jakartaTimeZone).format(calendarFormat);
}

export function shiftDate(day: string, offset: number): string | undefined {
  const date = parseCalendarDate(day).add(offset, "day");
  const year = date.year();
  return year >= 1 && year <= 9999 ? date.format(calendarFormat) : undefined;
}

export function jakartaWeek(day: string) {
  const monday = parseCalendarDate(day)
    .startOf("isoWeek")
    .format(calendarFormat);
  return {
    monday,
    sunday: shiftDate(monday, 6) ?? "9999-12-31",
    previous: shiftDate(monday, -7),
    next: shiftDate(monday, 7),
  };
}

export function formatDate(day: string) {
  return formatCalendarLabel(parseCalendarDate(day));
}

export function formatWeek(week: ReturnType<typeof jakartaWeek>) {
  const monday = parseCalendarDate(week.monday);
  const sunday = parseCalendarDate(week.sunday);
  if (monday.isSame(sunday, "month"))
    return `${monday.date()}–${formatDate(week.sunday)}`;
  return `${formatCalendarLabel(monday, !monday.isSame(sunday, "year"))} – ${formatCalendarLabel(sunday)}`;
}

export function readWeekSearch(search: Record<string, unknown>): {
  week?: string;
} {
  return { week: calendarDate.safeParse(search.week).data };
}
