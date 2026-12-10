import { createServerFn } from "@tanstack/react-start";
import { credentials, type AccountFeedback } from "./account-input";
import { updateAccount } from "./account.server";
import { requestSupabase } from "../../server/supabase.server";

export const submitAccount = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<AccountFeedback> => {
    const result = credentials.safeParse(data);
    if (!result.success) {
      return {
        message: "Check the highlighted fields.",
        fields: Object.fromEntries(
          Object.entries(result.error.flatten().fieldErrors).filter(
            ([field]) => field === "email" || field === "password",
          ),
        ),
      };
    }
    return updateAccount(result.data);
  });

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const { error } = await requestSupabase().auth.signOut({ scope: "local" });
  return { success: !error };
});
