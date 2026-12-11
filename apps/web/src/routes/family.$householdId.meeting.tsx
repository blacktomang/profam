import { loadFeatureStyles } from "../feature-styles";
import moneyCss from "../features/ledger/money-totals.css?url&no-inline";
import goalCss from "../features/goals/goal-record.css?url&no-inline";
import meetingCss from "../features/meeting/meeting.css?url&no-inline";
import { createFileRoute } from "@tanstack/react-router";
import { readWeekSearch } from "../features/ledger/jakarta-week";
import { loadMeeting } from "../features/meeting/meeting-functions";
import { MeetingView } from "../features/meeting/meeting-view";

export const Route = createFileRoute("/family/$householdId/meeting")({
  beforeLoad: ({ preload }) =>
    loadFeatureStyles([moneyCss, goalCss, meetingCss], preload),
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadMeeting({ data: { householdId: params.householdId, week: deps.week } }),
  component: WeeklyMeeting,
});

function WeeklyMeeting() {
  const { householdId } = Route.useParams();
  const { week } = Route.useSearch();
  const meeting = Route.useLoaderData();
  return (
    <MeetingView
      key={meeting.week.monday}
      householdId={householdId}
      meeting={meeting}
      roomWeek={week ? meeting.week.monday : meeting.completedWeek}
    />
  );
}
