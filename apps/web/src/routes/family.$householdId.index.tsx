import { createFileRoute } from "@tanstack/react-router";
import { loadFeatureStyles } from "../feature-styles";
import goalCss from "../features/goals/goal-record.css?url&no-inline";
import weeklyHomeCss from "../features/household/weekly-home.css?url&no-inline";
import { WeeklyHome } from "../features/household/weekly-home";
import { loadWeeklyOverview } from "../features/household/weekly-overview-functions";
import { readWeekSearch } from "../features/ledger/jakarta-week";
import moneyCss from "../features/ledger/money-totals.css?url&no-inline";

export const Route = createFileRoute("/family/$householdId/")({
  beforeLoad: ({ preload }) =>
    loadFeatureStyles([weeklyHomeCss, moneyCss, goalCss], preload),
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
  return (
    <WeeklyHome householdId={householdId} overview={Route.useLoaderData()} />
  );
}
