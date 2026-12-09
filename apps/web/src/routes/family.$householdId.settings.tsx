import { createFileRoute } from "@tanstack/react-router";
import { ScheduleSettings } from "../features/meeting/schedule-settings";
import { ChildSettings } from "../features/children/child-settings";
import { AdultSettings } from "../features/settings/adult-settings";
import { loadSettings } from "../features/settings/settings-functions";

export const Route = createFileRoute("/family/$householdId/settings")({
  loader: ({ params }) => loadSettings({ data: params.householdId }),
  component: FamilySettings,
});

function FamilySettings() {
  const { householdId } = Route.useParams();
  const settings = Route.useLoaderData();
  return (
    <>
      <h1>Family settings</h1>
      <ScheduleSettings
        householdId={householdId}
        schedule={settings.schedule}
        isOwner={settings.isOwner}
      />
      <AdultSettings householdId={householdId} settings={settings} />
      <ChildSettings householdId={householdId} settings={settings} />
    </>
  );
}
