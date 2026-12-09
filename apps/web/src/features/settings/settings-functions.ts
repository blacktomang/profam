import { createServerFn } from "@tanstack/react-start";
import { householdIdInput } from "../household/household-input";
import {
  acceptance,
  settingsMutation,
  type SettingsFeedback,
} from "./invitation-input";
import {
  changeSettings,
  invitationSession,
  joinHousehold,
  readSettings,
} from "./settings.server";

export const loadSettings = createServerFn()
  .validator(householdIdInput)
  .handler(({ data }) => readSettings(data));

export const saveSettings = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<SettingsFeedback> => {
    const result = settingsMutation.safeParse(data);
    return result.success
      ? changeSettings(result.data)
      : {
          message:
            "Enter a valid email address or select a valid family member.",
        };
  });

export const loadInvitation = createServerFn().handler(() =>
  invitationSession(),
);

export const acceptInvitation = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<{ id?: string; message?: string }> => {
    const result = acceptance.safeParse(data);
    return result.success
      ? joinHousehold(result.data)
      : {
          message:
            "Enter your display name and check that you opened the full invitation link.",
        };
  });
