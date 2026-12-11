import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { featureStylePrecedence } from "../../feature-styles";
import goalRecordCss from "./goal-record.css?url&no-inline";
import { GoalDetails } from "./goal-details";
import { goalNoteFields, goalStatusLabel } from "./goal-input";
import { saveGoal } from "./goal-functions";
import type { readEditableGoals } from "./goals.server";

type WeeklyData = Awaited<ReturnType<typeof readEditableGoals>>;
type Goal = WeeklyData["goals"][number];
type Person = WeeklyData["editable"][number];

export function WeeklyGoals({
  householdId,
  data,
}: {
  householdId: string;
  data: WeeklyData;
}) {
  const canEdit = (goal: Goal) =>
    data.editable.find((person) =>
      person.kind === "adult"
        ? person.id === goal.adult_id
        : person.id === goal.child_id,
    );
  const newGoals = data.editable.filter(
    (person) =>
      !data.goals.some((goal) =>
        person.kind === "adult"
          ? person.id === goal.adult_id
          : person.id === goal.child_id,
      ),
  );
  const records = [
    ...data.goals.map((goal) => ({
      key: goal.adult_id ? `adult:${goal.adult_id}` : `child:${goal.child_id}`,
      goal,
      name: goal.name,
      person: canEdit(goal),
    })),
    ...newGoals.map((person) => ({
      key: `${person.kind}:${person.id}`,
      goal: undefined,
      name: person.name,
      person,
    })),
  ];

  return (
    <section
      className="card"
      id="weekly-goals"
      tabIndex={-1}
      aria-labelledby="weekly-goals-title"
    >
      <link
        rel="stylesheet"
        href={goalRecordCss}
        precedence={featureStylePrecedence}
      />
      <h2 id="weekly-goals-title">Weekly goals</h2>
      {data.goals.length === 0 && <p>No goals recorded for this week.</p>}
      <div className="weekly-goal-records">
        {records.map(({ key, goal, name, person }) => (
          <article key={key} className="goal-record">
            <h3>{name}</h3>
            {goal && <GoalDetails goal={goal} />}
            {person && (
              <GoalEditor
                householdId={householdId}
                person={person}
                week={data.week.monday}
                goal={goal}
                canCarry={Boolean(data.week.next)}
              />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function GoalEditor({
  householdId,
  week,
  person,
  goal,
  canCarry,
}: {
  householdId: string;
  week: string;
  person: Person;
  goal?: Goal;
  canCarry?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  }>();

  async function submit(
    event: FormEvent<HTMLFormElement>,
    operation: "save" | "carry",
  ) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    try {
      const result = await saveGoal({
        data: {
          ...values,
          householdId,
          operation,
          week,
          person,
          goalId: goal?.id,
        },
      });
      setFeedback(result);
      if (result.success) void router.invalidate();
    } catch {
      setFeedback({
        success: false,
        message:
          "Couldn't save the goal. Your input is available to try again.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {feedback && <FormFeedback {...feedback} />}
      <details>
        <summary>{goal ? "Edit goal" : "Set a goal"}</summary>
        <form onSubmit={(event) => submit(event, "save")}>
          <label>
            Goal title
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={goal?.title}
            />
          </label>
          <label>
            Next step (optional)
            <input
              name="next_step"
              maxLength={250}
              defaultValue={goal?.next_step ?? ""}
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={goal?.status ?? "planned"}>
              {Object.entries(goalStatusLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {goalNoteFields.map(([field, label]) => (
            <label key={field}>
              {label} (optional)
              <textarea
                name={field}
                maxLength={250}
                rows={2}
                defaultValue={goal?.[field] ?? ""}
              />
            </label>
          ))}
          <button disabled={pending}>Save goal</button>
        </form>
      </details>
      {canCarry && goal && goal.status !== "done" && (
        <details>
          <summary>Set again next week</summary>
          <form onSubmit={(event) => submit(event, "carry")}>
            <label>
              Revised next step
              <input name="next_step" required maxLength={250} />
            </label>
            <button disabled={pending}>Set goal for next week</button>
          </form>
        </details>
      )}
    </>
  );
}
