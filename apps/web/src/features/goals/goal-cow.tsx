import type { z } from "zod";
import type { goalStatus } from "./goal-input";

const poses = {
  planned: "waving",
  in_progress: "encouraging",
  done: "celebrating",
} satisfies Record<z.infer<typeof goalStatus>, string>;

export function GoalCow({
  status = "planned",
}: {
  status?: z.infer<typeof goalStatus>;
}) {
  return (
    <img
      className="goal-cow"
      src={`/brand/cow-${poses[status]}.webp`}
      width={192}
      height={192}
      alt=""
    />
  );
}
