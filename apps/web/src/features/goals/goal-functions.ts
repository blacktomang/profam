import { createServerFn } from "@tanstack/react-start";
import { goalChange } from "./goal-input";
import { changeGoal } from "./goals.server";

export const saveGoal = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) => {
    const result = goalChange.safeParse(data);
    return result.success
      ? changeGoal(result.data)
      : {
          success: false,
          message:
            "Enter a title or next step and check the length of your notes.",
        };
  });
