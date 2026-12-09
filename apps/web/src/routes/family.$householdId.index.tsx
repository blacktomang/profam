import { createFileRoute, Link } from "@tanstack/react-router";
import { loadLedger } from "../features/ledger/ledger-functions";
import { MoneyTotals } from "../features/ledger/ledger-summary";
import { TransactionForm } from "../features/ledger/transaction-form";

export const Route = createFileRoute("/family/$householdId/")({
  loader: ({ params }) =>
    loadLedger({ data: { householdId: params.householdId } }),
  component: Household,
});

function Household() {
  const { householdId } = Route.useParams();
  const { today, userId, totals } = Route.useLoaderData();
  return (
    <>
      <h1>This week</h1>
      <section className="card">
        <h2>Shared money</h2>
        <MoneyTotals totals={totals} />
        <Link to="/family/$householdId/money" params={{ householdId }}>
          Review transactions
        </Link>
      </section>
      <section className="card">
        <h2>Add shared money</h2>
        <TransactionForm
          householdId={householdId}
          storageKey={`profam-ledger:${householdId}:${userId}`}
          initial={{
            kind: "expense",
            amount: "",
            category: "",
            label: "",
            date: today,
          }}
        />
      </section>
    </>
  );
}
