import dayjs, { type Dayjs } from "dayjs";
import english from "dayjs/locale/en.js";
import isoWeek from "dayjs/plugin/isoWeek.js";
import timezone from "dayjs/plugin/timezone.js";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isoWeek);

export { dayjs };

export const jakartaTimeZone = "Asia/Jakarta";
const dateLabelLocale = dayjs.locale(
  {
    ...english,
    name: "en-id",
    monthsShort: "Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec".split(" "),
  },
  undefined,
  true,
);

export function formatCalendarLabel(date: Dayjs, includeYear = true) {
  const label = date.locale(dateLabelLocale).format("D MMM");
  return includeYear ? `${label} ${date.year()}` : label;
}

export function formatJakartaTimestamp(timestamp: string) {
  return formatCalendarLabel(dayjs.utc(timestamp).tz(jakartaTimeZone));
}

export function formatInvitationDeadline(timestamp: string) {
  return dayjs
    .utc(timestamp)
    .tz(jakartaTimeZone)
    .format("D MMM YYYY [at] HH:mm:ss [WIB]");
}
