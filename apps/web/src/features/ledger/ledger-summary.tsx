import {
  CalendarBlankIcon,
  CaretDownIcon,
  DownloadSimpleIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { featureStylePrecedence } from "../../feature-styles";
import moneyTotalsCss from "./money-totals.css?url&no-inline";
import { formatWeek, jakartaWeek } from "./jakarta-week";
import { formatRupiah, type summarizeMoney } from "./rupiah";

export function MoneyTotals({
  totals,
}: {
  totals: ReturnType<typeof summarizeMoney>;
}) {
  const income = formatRupiah(totals.income);
  const expenses = formatRupiah(totals.expenses);
  const net = formatRupiah(totals.net);
  const needsWideRows = [income, expenses, net].some(
    (amount) => amount.length > 14,
  );
  return (
    <>
      <link
        rel="stylesheet"
        href={moneyTotalsCss}
        precedence={featureStylePrecedence}
      />
      <dl
        className={
          needsWideRows ? "money-totals money-totals-wide" : "money-totals"
        }
      >
        <div>
          <dt>
            <DownloadSimpleIcon
              aria-hidden="true"
              size={19}
              className="ui-icon"
            />{" "}
            In
          </dt>
          <dd>{income}</dd>
        </div>
        <div>
          <dt>
            <UploadSimpleIcon
              aria-hidden="true"
              size={19}
              className="ui-icon"
            />{" "}
            Out
          </dt>
          <dd>{expenses}</dd>
        </div>
        <div>
          <dt>Net</dt>
          <dd>{net}</dd>
        </div>
      </dl>
    </>
  );
}

export function WeekNavigation({
  week,
  path,
  allowNext = true,
}: {
  week: ReturnType<typeof jakartaWeek>;
  path: string;
  allowNext?: boolean;
}) {
  const link = (day: string) => `${path}?week=${encodeURIComponent(day)}`;
  return (
    <div className="week-navigation">
      <p className="week-range">{formatWeek(week)}</p>
      <details key={week.monday}>
        <summary className="button secondary">
          <CalendarBlankIcon aria-hidden="true" size={19} className="ui-icon" />
          Change week
          <CaretDownIcon aria-hidden="true" size={16} className="ui-icon" />
        </summary>
        <nav className="links" aria-label="Choose week">
          {week.previous && <a href={link(week.previous)}>Previous week</a>}
          <a href={path}>Current week</a>
          {week.next && allowNext && <a href={link(week.next)}>Next week</a>}
        </nav>
      </details>
    </div>
  );
}
