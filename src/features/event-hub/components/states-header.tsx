import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';

/** What the accounting chip of a row means; the stop lists' card help repeats it word for word (page 14 ruling 5). */
export const STATES_ACCOUNTING_INFO =
  'The shift accounting is shown only when it has moved past draft (in review or approved); draft is the default and is not repeated on every row, and no accounting badge appears before any period has been calculated.';

const STATES_INFO = `Physical, coding and investigation state of each event. ${STATES_ACCOUNTING_INFO}`;

/** Header of the event list's States column, with what the chips mean (the accounting draft state is not shown). */
export function StatesHeader() {
  return (
    <span className="inline-flex items-center gap-1">
      States
      <KpiInfo label="States" text={STATES_INFO} />
    </span>
  );
}
