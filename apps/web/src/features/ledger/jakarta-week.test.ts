import { describe, expect, it } from "vitest";
import { jakartaToday, jakartaWeek } from "./jakarta-week";
import { summarizeMoney } from "./rupiah";

describe("Jakarta ledger week", () => {
  it("rolls over from Sunday immediately at midnight in Jakarta", () => {
    const sunday = jakartaToday(new Date("2026-12-06T16:59:59.999Z"));
    const monday = jakartaToday(new Date("2026-12-06T17:00:00.000Z"));
    expect(jakartaWeek(sunday)).toMatchObject({
      monday: "2026-11-30",
      sunday: "2026-12-06",
    });
    expect(jakartaWeek(monday)).toMatchObject({
      monday: "2026-12-07",
      sunday: "2026-12-13",
    });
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
