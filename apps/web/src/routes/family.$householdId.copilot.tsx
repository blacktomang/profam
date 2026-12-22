import { createFileRoute } from "@tanstack/react-router";
import { loadFeatureStyles } from "../feature-styles";
import { AgentCopilot } from "../features/agent/agent-copilot";
import copilotCss from "../features/agent/agent-copilot.css?url&no-inline";
import { loadAgentHousehold } from "../features/agent/agent-functions";
import { readWeekSearch } from "../features/ledger/jakarta-week";

export const Route = createFileRoute("/family/$householdId/copilot")({
  head: () => ({
    scripts: [{ type: "module", src: "/agent-runtime.js" }],
  }),
  beforeLoad: ({ preload }) => loadFeatureStyles([copilotCss], preload),
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadAgentHousehold({
      data: { householdId: params.householdId, week: deps.week },
    }),
  component: HouseholdCopilotPage,
});

function HouseholdCopilotPage() {
  const snapshot = Route.useLoaderData();
  return <AgentCopilot key={snapshot.week.monday} initialSnapshot={snapshot} />;
}
