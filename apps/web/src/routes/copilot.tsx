import { createFileRoute } from "@tanstack/react-router";
import { loadFeatureStyles } from "../feature-styles";
import { AgentCopilot } from "../features/agent/agent-copilot";
import copilotCss from "../features/agent/agent-copilot.css?url&no-inline";
import { createDemoHouseholdSnapshot } from "../features/agent/demo-household";

export const Route = createFileRoute("/copilot")({
  head: () => ({
    scripts: [{ type: "module", src: "/agent-runtime.js" }],
  }),
  beforeLoad: ({ preload }) => loadFeatureStyles([copilotCss], preload),
  loader: () => createDemoHouseholdSnapshot(),
  component: DemoCopilotPage,
});

function DemoCopilotPage() {
  const snapshot = Route.useLoaderData();
  return <AgentCopilot initialSnapshot={snapshot} />;
}
