import type { MonthCloseView } from '@/api/v2/types/month-close';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';

/**
 * The "Month ends" row of Close status, for every reader (page 37 ruling 11): "22 Nov 06:00 · not ended yet" or
 * "Ended 22 Nov 06:00", in the short plant form. Server facts only; the rule is in the card's help.
 */
export function MonthEndRow({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const { monthEnded, monthEndsAt } = view.prerequisites;
  const at = formatShortDateTime(monthEndsAt, { timeZone: view.deadlines.timezone, ...pref });
  return (
    <div className="contents" data-testid="close-month-end">
      <dt className="text-muted-foreground">Month ends</dt>
      <dd data-testid="close-month-end-status" data-ended={monthEnded}>
        <span>{monthEnded ? `Ended ${at}` : `${at} · not ended yet`}</span>
      </dd>
    </div>
  );
}
