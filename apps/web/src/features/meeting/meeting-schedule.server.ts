import "@tanstack/react-start/server-only";
import type { RequestSupabase } from "../../server/supabase.server";
import type { MeetingSchedule } from "./meeting-schedule";

export async function readMeetingSchedule(
  supabase: RequestSupabase,
  householdId: string,
): Promise<MeetingSchedule | null> {
  const { data, error } = await supabase
    .from("households")
    .select("meeting_day,meeting_time")
    .eq("id", householdId)
    .single<{ meeting_day: number | null; meeting_time: string | null }>();
  if (error) throw new Error("Couldn't load the meeting schedule.");
  return data.meeting_day === null
    ? null
    : { weekday: data.meeting_day, time: data.meeting_time?.slice(0, 5) ?? "" };
}
