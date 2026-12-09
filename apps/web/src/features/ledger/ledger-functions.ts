import { createServerFn } from "@tanstack/react-start";
import { householdWeekInput } from "./jakarta-week";
import { ledgerChange, type LedgerFeedback } from "./ledger-input";
import { changeLedger, loadLedgerForAdult } from "./ledger.server";

export const loadLedger = createServerFn()
  .validator(householdWeekInput)
  .handler(({ data }) => loadLedgerForAdult(data.householdId, data.week));

export const saveLedger = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<LedgerFeedback> => {
    const result = ledgerChange.safeParse(data);
    if (!result.success)
      return {
        message: "Check the highlighted fields.",
        fields: result.error.flatten().fieldErrors as LedgerFeedback["fields"],
      };
    return changeLedger(result.data);
  });
