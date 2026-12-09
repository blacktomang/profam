import { describe, expect, it } from "vitest";
import { dayjs } from "../../dates";
import { latestCompletedWeek, nextMeeting } from "./meeting-schedule";

describe("weekly meeting scheduling", () => {
  it("opens the completed week based on Jakarta midnight", () => {
    expect(latestCompletedWeek(dayjs.utc("2026-12-06T16:59:59Z"))).toBe(
      "2026-11-23",
    );
    expect(latestCompletedWeek(dayjs.utc("2026-12-06T17:00:00Z"))).toBe(
      "2026-11-30",
    );
  });

  it("finds the next local occurrence including meetings just after midnight", () => {
    const now = dayjs.utc("2026-12-06T16:30:00Z");
    const schedule = { weekday: 1, time: "00:15" };
    expect(nextMeeting(schedule, now)?.instant?.toISOString()).toBe(
      "2026-12-06T17:15:00.000Z",
    );
    expect(nextMeeting(schedule, now.add(46, "minute"))?.date).toBe(
      "2026-12-14",
    );
    expect(nextMeeting({ weekday: 1, time: "" }, now)).toMatchObject({
      date: "2026-12-07",
      instant: null,
    });
  });
});
