import { z } from "zod";
import { householdIdInput } from "../household/household-input";

export const calendarDate = z.iso
  .date()
  .refine((value) => !value.startsWith("0000"), "Choose a valid date.");
export const householdWeekInput = z.object({
  householdId: householdIdInput,
  week: calendarDate.optional(),
});
const dateInJakarta = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dateLabel = new Intl.DateTimeFormat("en-ID", {
  timeZone: "UTC",
  dateStyle: "medium",
});

export function jakartaToday(now = new Date()) {
  const parts = dateInJakarta.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function shiftDate(day: string, offset: number): string | undefined {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  const year = date.getUTCFullYear();
  return year >= 1 && year <= 9999
    ? date.toISOString().slice(0, 10)
    : undefined;
}

export function jakartaWeek(day: string) {
  const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
  const monday = shiftDate(day, -((weekday + 6) % 7)) ?? "0001-01-01";
  return {
    monday,
    sunday: shiftDate(monday, 6) ?? "9999-12-31",
    previous: shiftDate(monday, -7),
    next: shiftDate(monday, 7),
  };
}

export function formatDate(day: string) {
  return dateLabel.format(new Date(`${day}T00:00:00.000Z`));
}

export function readWeekSearch(search: Record<string, unknown>): {
  week?: string;
} {
  return { week: calendarDate.safeParse(search.week).data };
}
