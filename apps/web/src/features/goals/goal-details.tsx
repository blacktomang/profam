import { goalNoteFields, goalStatusLabel, type goalStatus } from "./goal-input";
import type { z } from "zod";
import { GoalCow } from "./goal-cow";

type GoalDetailsData = {
  title: string;
  next_step: string | null;
  status: z.infer<typeof goalStatus>;
} & Record<(typeof goalNoteFields)[number][0], string | null>;

export function GoalDetails({ goal }: { goal: GoalDetailsData }) {
  const notes = goalNoteFields.filter(([field]) => goal[field]);
  return (
    <div className="goal-detail">
      <div>
        <p className="goal-title">
          <strong>{goal.title}</strong>
          <span className="goal-status">{goalStatusLabel[goal.status]}</span>
        </p>
        {goal.next_step && <p>Next step: {goal.next_step}</p>}
        {notes.length > 0 && (
          <dl className="goal-notes">
            {notes.map(([field, label]) => (
              <div key={field}>
                <dt>{label}</dt>
                <dd>{goal[field]}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <GoalCow status={goal.status} />
    </div>
  );
}
