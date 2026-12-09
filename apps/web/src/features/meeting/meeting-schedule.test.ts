import { describe, expect, it } from "vitest";
import { dayjs } from "../../dates";
import {
  latestCompletedWeek,
  meetingCalendar,
  nextMeeting,
} from "./meeting-schedule";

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

  it("generates a recurring invitation with RSVP and a stable cancellation UID", () => {
    const instant = dayjs.utc("2026-12-07T12:00:00Z");
    const link = "https://example.test/family/household/meeting";
    const participants = {
      sender: "family@example.test",
      recipient: "member@example.test",
      sequence: 1,
    };
    const invite = meetingCalendar(instant, "household", link, instant, {
      ...participants,
      method: "REQUEST",
    });
    const cancel = meetingCalendar(instant, "household", link, instant, {
      ...participants,
      sequence: 2,
      method: "CANCEL",
    });
    expect(invite).toContain(
      "DTSTART:20261207T120000Z\r\nDTEND:20261207T121500Z",
    );
    expect(invite).toContain("RRULE:FREQ=WEEKLY");
    expect(invite).toContain("METHOD:REQUEST");
    expect(invite).toContain(
      "ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:member@example.test",
    );
    expect(invite).toContain("ORGANIZER;CN=Profam:mailto:family@example.test");
    expect(invite).toContain(`URL:${link}`);
    expect(cancel).toContain("UID:household@profam");
    expect(cancel).toContain("METHOD:CANCEL");
    expect(cancel).toContain("SEQUENCE:2");
  });
});
