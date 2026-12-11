import { createFileRoute } from "@tanstack/react-router";
import { loadFeatureStyles } from "../feature-styles";
import goalCss from "../features/goals/goal-record.css?url&no-inline";
import { readWeekSearch } from "../features/ledger/jakarta-week";
import moneyCss from "../features/ledger/money-totals.css?url&no-inline";
import { loadMeetingRoom } from "../features/meeting/meeting-functions";
import { MeetingView } from "../features/meeting/meeting-view";
import meetingCss from "../features/meeting/meeting.css?url&no-inline";

export const Route = createFileRoute("/family/$householdId/meeting-room")({
  beforeLoad: ({ preload }) =>
    loadFeatureStyles([moneyCss, goalCss, meetingCss], preload),
  validateSearch: readWeekSearch,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: ({ params, deps }) =>
    loadMeetingRoom({
      data: { householdId: params.householdId, week: deps.week },
    }),
  pendingComponent: () => <p role="status">Opening the meeting room…</p>,
  component: MeetingRoom,
});

function MeetingRoom() {
  const { householdId } = Route.useParams();
  const meeting = Route.useLoaderData();
  return (
    <MeetingView
      key={meeting.week.monday}
      householdId={householdId}
      meeting={meeting}
      room
    />
  );
}
