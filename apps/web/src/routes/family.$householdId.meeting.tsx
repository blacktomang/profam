import { createFileRoute } from "@tanstack/react-router";
import { readWeekSearch } from "../features/ledger/jakarta-week";
import { loadMeeting } from "../features/meeting/meeting-functions";
import { MeetingView } from "../features/meeting/meeting-view";

export const Route = createFileRoute("/family/$householdId/meeting")({
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadMeeting({ data: { householdId: params.householdId, week: deps.week } }),
  component: WeeklyMeeting,
});

function WeeklyMeeting() {
  const { householdId } = Route.useParams();
  const meeting = Route.useLoaderData();
  return (
    <MeetingView
      key={meeting.week.monday}
      householdId={householdId}
      meeting={meeting}
    />
  );
}
