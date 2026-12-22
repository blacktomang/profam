import {
  BookOpenIcon,
  CalendarBlankIcon,
  CaretRightIcon,
  CheckSquareIcon,
  GearIcon,
  ReceiptIcon,
  SparkleIcon,
} from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { featureStylePrecedence } from "../../feature-styles";
import { GoalCow } from "../goals/goal-cow";
import { goalStatusLabel } from "../goals/goal-input";
import { WeeklyGoals } from "../goals/weekly-goals";
import { jakartaWeek } from "../ledger/jakarta-week";
import { MoneyTotals, WeekNavigation } from "../ledger/ledger-summary";
import { formatRupiah } from "../ledger/rupiah";
import weeklyHomeCss from "./weekly-home.css?url&no-inline";
import type { loadWeeklyOverview } from "./weekly-overview-functions";

type WeeklyOverview = Awaited<ReturnType<typeof loadWeeklyOverview>>;

export function WeeklyHome({
  householdId,
  overview,
}: {
  householdId: string;
  overview: WeeklyOverview;
}) {
  const { today, goals, totals, recent, meeting, completedWeek } = overview;
  const currentWeek = jakartaWeek(today).monday === goals.week.monday;
  const params = { householdId };
  const search = { week: currentWeek ? undefined : goals.week.monday };
  const featured = goals.goals.find((goal) => goal.child_id) ?? goals.goals[0];
  const otherGoals = goals.goals.filter((goal) => goal.id !== featured?.id);
  const lesson = goals.goals.find((goal) => goal.lesson)?.lesson;
  const { recap, action } = meeting;

  return (
    <>
      <link
        rel="stylesheet"
        href={weeklyHomeCss}
        precedence={featureStylePrecedence}
      />
      <header className="page-heading home-page-heading">
        <h1>{currentWeek ? "This week" : "Weekly overview"}</h1>
        <WeekNavigation week={goals.week} path={`/family/${householdId}`} />
      </header>
      <div className="weekly-home">
        <section className="workspace-stack" aria-labelledby="family-progress">
          <h2 id="family-progress">How are we doing?</h2>
          <div className="card home-goals">
            <div className="home-card-heading">
              <p className="home-goal-label">
                {featured ? `${featured.name}’s goal` : "Family goals"}
              </p>
              <Link
                to="/family/$householdId"
                params={params}
                search={search}
                hash="weekly-goals"
                className="home-link"
              >
                {featured ? "View goals" : "Set a goal"}
                <CaretRightIcon aria-hidden="true" className="ui-icon" />
              </Link>
            </div>
            <div className="home-featured-goal">
              <div>
                <h3>{featured?.title ?? "What would you like to work on?"}</h3>
                {featured ? (
                  <>
                    <p className="goal-status">
                      {goalStatusLabel[featured.status]}
                    </p>
                    {(featured.outcome || featured.next_step) && (
                      <p>{featured.outcome ?? featured.next_step}</p>
                    )}
                  </>
                ) : (
                  <p>
                    Set one goal for the week and share your progress at the
                    family meeting.
                  </p>
                )}
              </div>
              <GoalCow status={featured?.status} />
            </div>
            {otherGoals.length > 0 && (
              <ul className="home-other-goals">
                {otherGoals.map((goal) => (
                  <li key={goal.id}>
                    <strong>{goal.name}</strong> · {goal.title}
                    <span className="goal-status">
                      {goalStatusLabel[goal.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <section className="card">
            <div className="home-card-heading">
              <h2>Family money</h2>
              <Link
                to="/family/$householdId/money"
                params={params}
                search={search}
                hash="add-transaction"
                className="button secondary"
              >
                Add transaction
              </Link>
            </div>
            <MoneyTotals totals={totals} />
            <Link
              to="/family/$householdId/money"
              params={params}
              search={search}
              className="home-link home-transaction"
            >
              <ReceiptIcon aria-hidden="true" size={20} className="ui-icon" />
              {recent
                ? `${recent.label} · ${formatRupiah(recent.amount)}`
                : "View transactions"}
              <CaretRightIcon aria-hidden="true" className="ui-icon" />
            </Link>
          </section>
        </section>
        <div className="workspace-stack">
          <section className="card home-meeting">
            <div className="home-row">
              <CalendarBlankIcon
                aria-hidden="true"
                size={30}
                className="ui-icon"
              />
              <div>
                <h2>Family meeting</h2>
                <p>
                  {meeting.upcoming ??
                    "Choose a time together in Family settings."}
                </p>
              </div>
            </div>
            <Link
              to="/family/$householdId/meeting"
              params={params}
              search={{ week: completedWeek }}
              className="button"
            >
              Open meeting agenda
            </Link>
          </section>
          <section className="card home-takeaway">
            <h2>What did we learn?</h2>
            <p>
              {lesson ??
                recap?.summary ??
                "Takeaways will appear here when your family shares a goal update or saves a recap."}
            </p>
            {recap && (
              <Link
                to="/family/$householdId/meeting"
                params={params}
                search={{ week: recap.week_start }}
                hash="meeting-recap"
                className="home-link"
              >
                <BookOpenIcon
                  aria-hidden="true"
                  size={20}
                  className="ui-icon"
                />
                Read meeting recap
              </Link>
            )}
          </section>
          <section className="card">
            <h2>What are we doing next?</h2>
            {action ? (
              <Link
                to="/family/$householdId/meeting"
                params={params}
                search={{ week: action.week }}
                hash={`action-${action.id}`}
                className="home-link home-follow-up"
              >
                <CheckSquareIcon
                  aria-hidden="true"
                  size={24}
                  className="ui-icon"
                />
                <span>
                  <strong>{action.description}</strong>
                  <br />
                  {action.assignee} · Open
                </span>
                <CaretRightIcon aria-hidden="true" className="ui-icon" />
              </Link>
            ) : (
              <p>No open follow-ups. Add one when you save a meeting recap.</p>
            )}
          </section>
          <Link
            to="/family/$householdId/copilot"
            params={params}
            search={search}
            className="home-link"
          >
            <SparkleIcon aria-hidden="true" size={21} className="ui-icon" />
            Meeting copilot
            <CaretRightIcon aria-hidden="true" className="ui-icon" />
          </Link>
          <Link
            to="/family/$householdId/settings"
            params={params}
            className="home-link"
          >
            <GearIcon aria-hidden="true" size={21} className="ui-icon" />
            Family settings
            <CaretRightIcon aria-hidden="true" className="ui-icon" />
          </Link>
        </div>
      </div>
      <WeeklyGoals householdId={householdId} data={goals} />
    </>
  );
}
