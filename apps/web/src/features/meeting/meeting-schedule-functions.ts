import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireHousehold } from "../../server/household-access.server";
import { householdIdInput } from "../household/household-input";
import { meetingScheduleInput } from "./meeting-schedule";

export const saveMeetingSchedule = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const input = z
      .object({
        householdId: householdIdInput,
        schedule: z.union([
          meetingScheduleInput,
          z.object({ weekday: z.literal(0), time: z.literal("") }),
        ]),
      })
      .safeParse(data);
    if (!input.success)
      return {
        success: false,
        message: "Choose a weekday and enter a valid time or leave it blank.",
      };
    const { householdId, schedule } = input.data;
    const { membership, supabase } = await requireHousehold(householdId);
    if (membership.role !== "owner")
      return {
        success: false,
        message: "Only the owner can change the meeting schedule.",
      };
    const { error, data: saved } = await supabase.rpc("set_meeting_schedule", {
      target: householdId,
      meeting_weekday: schedule.weekday || null,
      local_meeting_time: schedule.time || null,
    });
    return error || !saved
      ? {
          success: false,
          message: "Couldn't save the meeting schedule. Try again.",
        }
      : { success: true, message: "Meeting schedule saved." };
  });
