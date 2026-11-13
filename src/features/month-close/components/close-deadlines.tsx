import type { MonthCloseView } from '@/api/v2/types/month-close';
import { MONTH_CLOSE_STATE_TONES } from '@/features/ux-kit/labels/status-tones';
import { Section } from '@/features/ux-kit/page-layout/section';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { StatusIcon } from '@/lib/icons';
import { formatShortDate, formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { CLOSE_STATE_LABELS } from '../model/close-labels';
import { closeStatusHelp } from '../model/close-help';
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

/** The month's state as tone, glyph and word, from the shared tone map. */
function StateBadge({ view }: { view: MonthCloseView }) {
  const tone = toneOf(MONTH_CLOSE_STATE_TONES, view.state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="close-state" data-state={view.state}>
      {CLOSE_STATE_LABELS[view.state]}
    </StatusBadge>
  );
}

/** "Close status" (page 37 ruling 11): the state beside the title, then the month end and the working-day deadlines. */
export function CloseDeadlines({ view }: { view: MonthCloseView }) {
  const { deadlines, policy } = view;
  const pref = useCalendarPreference();
  const asOf = formatShortDateTime(view.asOf, { timeZone: deadlines.timezone, ...pref });
  return (
    <Section framed title="Close status" titleAside={<StateBadge view={view} />} help={closeStatusHelp(view, asOf)}>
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
