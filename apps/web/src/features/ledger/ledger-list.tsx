import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { FormFeedback } from "../../components/form-feedback";
import { featureStylePrecedence } from "../../feature-styles";
import ledgerCss from "./ledger-list.css?url&no-inline";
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
      <link
        rel="stylesheet"
        href={ledgerCss}
        precedence={featureStylePrecedence}
      />
      <h2>Transactions</h2>
      {feedback && <FormFeedback {...feedback} />}
      {ledger.entries.length === 0 ? (
        <p className="ledger-empty">
          No transactions this week. Add shared income or an expense to see it
          here.
        </p>
      ) : (
        <ul className="records ledger-entries">
          {ledger.entries.map((entry) => (
            <li key={entry.id}>
              <div className="ledger-entry">
                <div className="ledger-description">
                  <strong>{entry.label}</strong>
                  <span className="ledger-meta">
                    <span>
                      {entry.kind === "income" ? "Income" : "Expense"}
                    </span>
                    <span>{formatDate(entry.entry_date)}</span>
                    {entry.category && <span>{entry.category}</span>}
                  </span>
                </div>
                <span className="ledger-amount">
                  {entry.kind === "income" ? (
                    <DownloadSimpleIcon
                      aria-hidden="true"
                      className="ui-icon"
                      size={18}
                    />
                  ) : (
                    <UploadSimpleIcon
                      aria-hidden="true"
                      className="ui-icon"
                      size={18}
                    />
                  )}
                  {formatRupiah(entry.amount)}
                </span>
              </div>
              {entry.created_by === ledger.userId && (
                <div className="ledger-actions">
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
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
