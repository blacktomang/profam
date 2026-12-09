import { createFileRoute } from "@tanstack/react-router";
import { AdultSettings } from "../features/settings/adult-settings";
import { loadSettings } from "../features/settings/settings-functions";

export const Route = createFileRoute("/family/$householdId/settings")({
  loader: ({ params }) => loadSettings({ data: params.householdId }),
  component: FamilySettings,
});

function FamilySettings() {
  const { householdId } = Route.useParams();
  return (
    <>
      <h1>Family settings</h1>
      <AdultSettings
        householdId={householdId}
        settings={Route.useLoaderData()}
      />
    </>
  );
}
