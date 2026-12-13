import type { MonthCloseView } from '@/api/v2/types/month-close';
import { Section } from '@/features/ux-kit/page-layout/section';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { deadlinesHelp } from '../model/close-help';
import { MonthEndRow } from './close-month-end';

interface DeadlineRowProps {
  label: string;
  date: string;
  workingDay: number;
  overdue: boolean;
  testId: string;
}

/** "Quantities closed by · 24 Nov · working day 3", with the Overdue badge once the day has passed (D17). */
function DeadlineRow({ label, date, workingDay, overdue, testId }: DeadlineRowProps) {
  const pref = useCalendarPreference();
  return (
    <div className="contents" data-testid={testId} data-overdue={overdue}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2">
        <span>{formatShortDate(date, pref, false)} · working day {workingDay}</span>
        {overdue && <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="deadline-overdue">Overdue</StatusBadge>}
      </dd>
    </div>
  );
}

/** "Deadlines" (owner decision 1): the month end and the working-day deadlines, the rule behind the "?". */
export function CloseDeadlines({ view }: { view: MonthCloseView }) {
  const { deadlines, policy } = view;
  const pref = useCalendarPreference();
  return (
    <Section framed title="Deadlines" help={deadlinesHelp(view)}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <MonthEndRow view={view} />
        <DeadlineRow label="Quantities closed by" date={deadlines.quantitiesDue} workingDay={policy.quantitiesCloseWorkingDay} overdue={deadlines.quantitiesOverdue} testId="deadline-quantities" />
        <DeadlineRow label="Finance sign-off by" date={deadlines.financeDue} workingDay={policy.financeSignOffWorkingDay} overdue={deadlines.financeOverdue} testId="deadline-finance" />
        {deadlines.holidays.length > 0 && (
          <div className="contents">
            <dt className="text-muted-foreground">Holidays counted</dt>
            <dd>{deadlines.holidays.map((d) => formatShortDate(d, pref, false)).join(', ')}</dd>
          </div>
        )}
      </dl>
    </Section>
  );
}
