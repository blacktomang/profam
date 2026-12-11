import { createFileRoute } from "@tanstack/react-router";
import { featureStylePrecedence, loadFeatureStyles } from "../feature-styles";
import settingsCss from "../features/settings/family-settings.css?url&no-inline";
import { ScheduleSettings } from "../features/meeting/schedule-settings";
import { ChildSettings } from "../features/children/child-settings";
import { AdultSettings } from "../features/settings/adult-settings";
import { loadSettings } from "../features/settings/settings-functions";

export const Route = createFileRoute("/family/$householdId/settings")({
  beforeLoad: ({ preload }) => loadFeatureStyles([settingsCss], preload),
  loader: ({ params }) => loadSettings({ data: params.householdId }),
  component: FamilySettings,
});

function FamilySettings() {
  const { householdId } = Route.useParams();
  const settings = Route.useLoaderData();
  return (
    <>
      <link
        rel="stylesheet"
        href={settingsCss}
        precedence={featureStylePrecedence}
      />
      <header className="page-heading">
        <h1>Family settings</h1>
      </header>
      <div className="workspace-grid family-settings">
        <div className="workspace-stack">
          <AdultSettings householdId={householdId} settings={settings} />
          <ChildSettings householdId={householdId} settings={settings} />
        </div>
        <ScheduleSettings
          householdId={householdId}
          schedule={settings.schedule}
          isOwner={settings.isOwner}
        />
      </div>
    </>
  );
}
