import { loadFeatureStyles } from "../feature-styles";
import moneyCss from "../features/ledger/money-totals.css?url&no-inline";
import ledgerCss from "../features/ledger/ledger-list.css?url&no-inline";
import { createFileRoute } from "@tanstack/react-router";
import { readWeekSearch } from "../features/ledger/jakarta-week";
import { loadLedger } from "../features/ledger/ledger-functions";
import { LedgerList } from "../features/ledger/ledger-list";
import { MoneyTotals, WeekNavigation } from "../features/ledger/ledger-summary";

export const Route = createFileRoute("/family/$householdId/money")({
  beforeLoad: ({ preload }) =>
    loadFeatureStyles([moneyCss, ledgerCss], preload),
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadLedger({ data: { householdId: params.householdId, week: deps.week } }),
  component: FamilyMoney,
});

function FamilyMoney() {
  const { householdId } = Route.useParams();
  const ledger = Route.useLoaderData();
  return (
    <>
      <header className="page-heading">
        <h1>Family money</h1>
        <WeekNavigation
          week={ledger.week}
          path={`/family/${householdId}/money`}
        />
      </header>
      <section className="card panel-tint">
        <h2>Weekly totals</h2>
        <MoneyTotals totals={ledger.totals} />
      </section>
      <LedgerList householdId={householdId} ledger={ledger} />
    </>
  );
}
