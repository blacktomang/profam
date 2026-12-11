import { createServerFn } from "@tanstack/react-start";
import { latestCompletedWeek } from "./meeting-schedule";
import { householdWeekInput } from "../ledger/jakarta-week";
import { meetingChange } from "./meeting-input";
import { changeMeeting, loadMeetingForAdult } from "./meeting.server";

export const loadMeeting = createServerFn()
  .validator(householdWeekInput)
  .handler(({ data }) => loadMeetingForAdult(data.householdId, data.week));

export const saveMeeting = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(({ data }) => {
    const result = meetingChange.safeParse(data);
    return result.success
      ? changeMeeting(result.data)
      : {
          success: false,
          message:
            "Enter a recap and complete the description and adult for each action.",
        };
  });

export const loadMeetingRoom = createServerFn()
  .validator(householdWeekInput)
  .handler(({ data }) =>
    loadMeetingForAdult(data.householdId, data.week ?? latestCompletedWeek()),
  );
