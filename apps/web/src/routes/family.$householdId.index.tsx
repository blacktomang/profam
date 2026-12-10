import { loadFeatureStyles } from "../feature-styles";
import moneyCss from "../features/ledger/money-totals.css?url&no-inline";
import goalCss from "../features/goals/goal-record.css?url&no-inline";
import { createFileRoute, Link } from "@tanstack/react-router";
import { WeeklyGoals } from "../features/goals/weekly-goals";
import { loadWeeklyOverview } from "../features/household/weekly-overview-functions";
import { jakartaWeek, readWeekSearch } from "../features/ledger/jakarta-week";
import { MoneyTotals, WeekNavigation } from "../features/ledger/ledger-summary";
import { TransactionForm } from "../features/ledger/transaction-form";

export const Route = createFileRoute("/family/$householdId/")({
  beforeLoad: ({ preload }) => loadFeatureStyles([moneyCss, goalCss], preload),
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadWeeklyOverview({
      data: { householdId: params.householdId, week: deps.week },
    }),
  component: Household,
});

function Household() {
  const { householdId } = Route.useParams();
  const { today, userId, totals, goals } = Route.useLoaderData();
  const currentWeek = jakartaWeek(today).monday === goals.week.monday;
  return (
    <>
      <header className="page-heading">
        <h1>{currentWeek ? "This week" : "Weekly overview"}</h1>
        <WeekNavigation week={goals.week} path={`/family/${householdId}`} />
      </header>
      <div className="weekly-overview">
        <section className="card panel-tint">
          <h2>Shared money</h2>
          <MoneyTotals totals={totals} />
          <Link
            to="/family/$householdId/money"
            params={{ householdId }}
            search={{ week: currentWeek ? undefined : goals.week.monday }}
          >
            Review transactions
          </Link>
        </section>
        <div className="workspace-grid">
          <WeeklyGoals householdId={householdId} data={goals} />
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
        </div>
      </div>
    </>
  );
}
