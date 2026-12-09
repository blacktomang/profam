import { createServerFn } from "@tanstack/react-start";
import { childMutation } from "./child-profile-input";
import { changeChild } from "./child-profiles.server";

export const saveChildProfile = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) => {
    const result = childMutation.safeParse(data);
    return result.success
      ? changeChild(result.data)
      : {
          success: false,
          message: "Enter a display name and choose an active adult.",
        };
  });
