import { featureStylePrecedence } from "../../feature-styles";
import moneyTotalsCss from "./money-totals.css?url&no-inline";
import { formatDate, jakartaWeek } from "./jakarta-week";
import { formatRupiah, type summarizeMoney } from "./rupiah";

export function MoneyTotals({
  totals,
}: {
  totals: ReturnType<typeof summarizeMoney>;
}) {
  return (
    <>
      <link
        rel="stylesheet"
        href={moneyTotalsCss}
        precedence={featureStylePrecedence}
      />
      <dl className="money-totals">
        <div>
          <dt>Net cash flow</dt>
          <dd>{formatRupiah(totals.net)}</dd>
        </div>
        <div>
          <dt>Money in</dt>
          <dd>{formatRupiah(totals.income)}</dd>
        </div>
        <div>
          <dt>Money out</dt>
          <dd>{formatRupiah(totals.expenses)}</dd>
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
      <p className="context">
        {formatDate(week.monday)} to {formatDate(week.sunday)}
      </p>
      <nav className="links" aria-label="Choose week">
        {week.previous && <a href={link(week.previous)}>Previous week</a>}
        <a href={path}>Current week</a>
        {week.next && allowNext && <a href={link(week.next)}>Next week</a>}
      </nav>
    </div>
  );
}
