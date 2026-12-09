import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { formatDate } from "./jakarta-week";
import { type loadLedger, saveLedger } from "./ledger-functions";
import type { LedgerFeedback } from "./ledger-input";
import { formatRupiah } from "./rupiah";
import { TransactionForm } from "./transaction-form";

export function LedgerList({
  householdId,
  ledger,
}: {
  householdId: string;
  ledger: Awaited<ReturnType<typeof loadLedger>>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<LedgerFeedback>();

  async function remove(id: string) {
    if (!window.confirm("Delete this shared transaction?")) return;
    setPending(true);
    try {
      const result = await saveLedger({
        data: { operation: "delete", householdId, id },
      });
      setFeedback(result);
      if (result.success) void router.invalidate();
    } catch {
      setFeedback({ message: "Couldn't delete the transaction. Try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card">
      <h2>Transactions</h2>
      {feedback && <FormFeedback {...feedback} />}
      {ledger.entries.length === 0 ? (
        <p>No transactions in this week.</p>
      ) : (
        <ul className="records">
          {ledger.entries.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.label}</strong>
              <span>
                {entry.kind === "income" ? "Income" : "Expense"} ·{" "}
                {formatRupiah(entry.amount)} · {formatDate(entry.entry_date)}
                {entry.category && ` · ${entry.category}`}
              </span>
              {entry.created_by === ledger.userId && (
                <>
                  <details>
                    <summary>Correct transaction</summary>
                    <TransactionForm
                      householdId={householdId}
                      entryId={entry.id}
                      initial={{
                        amount: entry.amount,
                        label: entry.label,
                        category: entry.category ?? "",
                        kind: entry.kind,
                        date: entry.entry_date,
                      }}
                    />
                  </details>
                  <button
                    type="button"
                    className="secondary"
                    disabled={pending}
                    onClick={() => remove(entry.id)}
                  >
                    Delete transaction
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
