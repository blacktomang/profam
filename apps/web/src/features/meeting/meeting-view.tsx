import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { featureStylePrecedence } from "../../feature-styles";
import goalRecordCss from "../goals/goal-record.css?url&no-inline";
import { GoalDetails } from "../goals/goal-details";
import { formatDate } from "../ledger/jakarta-week";
import { MoneyTotals, WeekNavigation } from "../ledger/ledger-summary";
import { saveMeeting, type loadMeeting } from "./meeting-functions";
import type { MeetingChange, MeetingFeedback } from "./meeting-input";
import { RecapForm } from "./recap-form";
import meetingCss from "./meeting.css?url&no-inline";
import { MeetingStart } from "./meeting-start";

type Meeting = Awaited<ReturnType<typeof loadMeeting>>;

export function MeetingView({
  householdId,
  meeting,
}: {
  householdId: string;
  meeting: Meeting;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<
    MeetingFeedback & { operation: MeetingChange["operation"] }
  >();

  async function save(data: MeetingChange) {
    setPending(true);
    try {
      const result = await saveMeeting({ data });
      setFeedback({ ...result, operation: data.operation });
      if ("refresh" in result && result.refresh) await router.invalidate();
    } catch {
      setFeedback({
        success: false,
        operation: data.operation,
        message: "Couldn't save the change. Your input is available to retry.",
      });
    } finally {
      setPending(false);
    }
  }

  const finish = (actionId: string) =>
    save({ operation: "complete", householdId, actionId });
  return (
    <>
      <link
        rel="stylesheet"
        href={meetingCss}
        precedence={featureStylePrecedence}
      />
      <link
        rel="stylesheet"
        href={goalRecordCss}
        precedence={featureStylePrecedence}
      />
      <header className="page-heading">
        <h1>Weekly meeting</h1>
        <WeekNavigation
          week={meeting.week}
          path={`/family/${householdId}/meeting`}
          allowNext={meeting.allowNext}
        />
      </header>
      <MeetingStart
        householdId={householdId}
        upcoming={meeting.upcoming}
        hasCalendar={meeting.hasCalendar}
      />
      {feedback?.operation === "complete" && <FormFeedback {...feedback} />}
      <div className="workspace-grid meeting-workspace">
        <div className="workspace-stack">
          <section className="card panel-tint">
            <h2>{meeting.recap ? "Totals discussed" : "Shared money"}</h2>
            <MoneyTotals totals={meeting.recap?.totals ?? meeting.totals} />
            <ul className="meeting-prompts">
              <li>What came in and went out?</li>
              <li>What could we save or earn next week?</li>
            </ul>
          </section>
          <section className="card">
            <h2>Weekly goals</h2>
            <p className="meeting-prompt">
              What did each person learn or need help with?
            </p>
            {meeting.goals.length === 0 && (
              <p>No goals recorded for this week.</p>
            )}
            {meeting.goals.map((goal) => (
              <article className="goal-record" key={goal.id}>
                <h3>{goal.name}</h3>
                <GoalDetails goal={goal} />
              </article>
            ))}
          </section>
        </div>
        <div className="workspace-stack">
          <section className="card">
            <h2>Open actions from earlier weeks</h2>
            <MeetingActions
              actions={meeting.olderActions}
              pending={pending}
              onDone={finish}
            />
          </section>
          <section
            className="card"
            id="meeting-recap"
            tabIndex={-1}
            aria-labelledby="meeting-recap-title"
          >
            <h2 id="meeting-recap-title">Meeting recap</h2>
            {feedback?.operation === "recap" && <FormFeedback {...feedback} />}
            {feedback?.openSaved && !meeting.recap && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setFeedback(undefined);
                  void router.invalidate();
                }}
              >
                Open saved recap
              </button>
            )}
            {meeting.recap ? (
              <>
                <p className="recap-summary">{meeting.recap.summary}</p>
                <h3>Follow-up actions</h3>
                <MeetingActions
                  actions={meeting.actions}
                  pending={pending}
                  onDone={finish}
                />
              </>
            ) : (
              <RecapForm
                householdId={householdId}
                meeting={meeting}
                pending={pending}
                onSave={save}
              />
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function MeetingActions({
  actions,
  pending,
  onDone,
}: {
  actions: Meeting["actions"];
  pending: boolean;
  onDone: (id: string) => Promise<void>;
}) {
  return actions.length === 0 ? (
    <p>No actions to show.</p>
  ) : (
    <ul className="records">
      {actions.map((action) => (
        <li key={action.id} id={`action-${action.id}`} tabIndex={-1}>
          <strong>{action.description}</strong>
          <span className="meeting-action-meta">
            <span>{action.assignee}</span>
            <span>Week of {formatDate(action.week)}</span>
          </span>
          {action.done ? (
            <span className="success">Done</span>
          ) : (
            <button
              type="button"
              className="secondary"
              disabled={pending}
              onClick={() => onDone(action.id)}
            >
              Mark done
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
