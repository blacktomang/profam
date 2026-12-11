import { describe, expect, it } from "vitest";
import { dayjs, formatJakartaTimestamp } from "../../dates";
import {
  calendarDate,
  formatDate,
  formatWeek,
  jakartaToday,
  jakartaWeek,
} from "./jakarta-week";
import { summarizeMoney } from "./rupiah";

describe("Jakarta ledger week", () => {
  it("rolls over from Sunday immediately at midnight in Jakarta", () => {
    const sunday = jakartaToday(dayjs.utc("2026-12-06T16:59:59.999Z"));
    const monday = jakartaToday(dayjs.utc("2026-12-06T17:00:00.000Z"));
    expect(jakartaWeek(sunday)).toMatchObject({
      monday: "2026-11-30",
      sunday: "2026-12-06",
    });
    expect(jakartaWeek(monday)).toMatchObject({
      monday: "2026-12-07",
      sunday: "2026-12-13",
    });
  });

  it("validates and navigates the full database date range", () => {
    expect(calendarDate.safeParse("0001-01-01").success).toBe(true);
    expect(calendarDate.safeParse("0099-12-31").success).toBe(true);
    expect(calendarDate.safeParse("0000-01-01").success).toBe(false);
    expect(calendarDate.safeParse("2026-2-09").success).toBe(false);
    expect(calendarDate.safeParse("2026-02-29").success).toBe(false);
    expect(calendarDate.safeParse("2028-02-29").success).toBe(true);
    expect(jakartaWeek("0001-01-01")).toEqual({
      monday: "0001-01-01",
      sunday: "0001-01-07",
      previous: undefined,
      next: "0001-01-08",
    });
    expect(jakartaWeek("9999-12-31")).toEqual({
      monday: "9999-12-27",
      sunday: "9999-12-31",
      previous: "9999-12-20",
      next: undefined,
    });
  });

  it("formats calendar dates and converts invitation timestamps to Jakarta", () => {
    expect(formatDate("2026-12-07")).toBe("7 Dec 2026");
    expect(formatDate("2026-09-09")).toBe("9 Sept 2026");
    expect(formatDate("0001-09-09")).toBe("9 Sept 1");
    expect(formatWeek(jakartaWeek("2026-11-30"))).toBe("30 Nov – 6 Dec 2026");
    expect(formatWeek(jakartaWeek("2026-12-28"))).toBe(
      "28 Dec 2026 – 3 Jan 2027",
    );
    expect(formatJakartaTimestamp("2026-12-06T17:00:00.000Z")).toBe(
      "7 Dec 2026",
    );
    expect(formatJakartaTimestamp("2026-12-06T16:59:59.999Z")).toBe(
      "6 Dec 2026",
    );
    expect(formatJakartaTimestamp("2026-12-06T19:00:00+02:00")).toBe(
      "7 Dec 2026",
    );
  });

  it("preserves exact integer totals and handles an empty week", () => {
    expect(summarizeMoney([])).toEqual({
      income: "0",
      expenses: "0",
      net: "0",
    });
    expect(
      summarizeMoney([
        { kind: "income", amount: "9007199254740991" },
        { kind: "income", amount: "10" },
        { kind: "expense", amount: "5" },
      ]),
    ).toEqual({
      income: "9007199254741001",
      expenses: "5",
      net: "9007199254740996",
    });
  });
});
