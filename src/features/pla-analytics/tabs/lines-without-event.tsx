import { Link } from 'react-router-dom';
import { useLinesWithoutEvent } from '@/api/v2/queries/pla-analytics';
import type { LineWithoutEventView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { displayCount } from '@/features/ux-kit/format/plural';
import { humanize } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { lineEvidenceText, linesWithoutEventQuery } from '../model/lines-without-event';
import { periodLabel } from '../model/period-label';
import { LOSS_BREAKDOWN_EYEBROW } from '../model/display';
import { oneUnitScope, rowsUnit, windowCrossesYear } from '../model/reconciliation-card';
import { ReportCard } from '../components/report-card';

/** Columns the band has already fixed, or that are the same on every row, are left out (owner page rules, UI review X6): one unit, one loss kind left by the component. */
interface LineColumns {
  oneUnit: boolean;
  oneKind: boolean;
  /** the window crosses a new year: period dates carry the year (page 6 ruling 12) */
  withYear: boolean;
}

function columnsOf(env: { timezone: string; unitName: (id: string) => string }, pref: CalendarPreference, hide: LineColumns): Array<DataTableColumn<LineWithoutEventView>> {
  return [
    {
      id: 'period',
      header: 'Period',
      nowrap: true,
      cell: (line) => {
        const label = periodLabel({ localDate: line.localDate, shiftName: line.shiftName, utcStart: line.periodStart }, env.timezone, pref, hide.withYear);
        if (!line.planId) return <NoPlanLink />;
        return (
          <Link className="underline underline-offset-2" to={periodPath(line.planId, line.periodId)} data-testid="line-without-event-period">
            {label}
          </Link>
        );
      },
    },
    ...(hide.oneUnit ? [] : [{ id: 'unit', header: 'Unit', nowrap: true, cell: (line: LineWithoutEventView) => env.unitName(line.unitId) }]),
    ...(hide.oneKind ? [] : [{ id: 'kind', header: 'Loss kind', cell: (line: LineWithoutEventView) => humanize(line.kind) }]),
    { id: 'quantity', header: 'Lost quantity', align: 'right', nowrap: true, cell: (line) => <Quantity value={line.quantity} uom={line.uom} /> },
    { id: 'reason', header: 'Reason', cell: (line) => line.reasonLabel ?? 'Not coded' },
    // at most two lines, the full sentence in its title (UI review 3.8, skill §13 rule 15)
    { id: 'evidence', header: 'Evidence', cell: (line) => <span className="line-clamp-2 break-words" title={lineEvidenceText(line)} data-testid="line-evidence">{lineEvidenceText(line)}</span> },
  ];
}

/**
 * The loss lines of an OEE component that explain no event (QA PLA M3 re-test): the Performance drill of a
 * manual line opened "No loss events in this window". The server lists the lines with their reason and
 * evidence; each opens its period. Nothing is shown when every line has an event.
 */
export function LinesWithoutEvent({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const query = useLinesWithoutEvent(linesWithoutEventQuery(scope), env.timezone);
  const data = query.data?.data;
  if (!data || data.total === 0) return null;
  // the count and the truncation stay in the title; the help explains, without repeating them (owner page rules)
  const shown = data.items.length < data.total ? `, the ${displayCount(data.items.length)} largest` : '';
  const what = `Loss lines of this ${scope.eventOee === 'all' ? 'scope' : `component (${humanize(scope.eventOee)})`} that explain no stop or event: they were entered on the period with their reason and evidence. Each opens its period.`;
  // every listed line on one unit: the column drops out and the title names the unit once (UI review X6)
  const unit = rowsUnit(scope, env.units, data.items, (line) => line.unitId);
  const hide = { oneUnit: oneUnitScope(scope, env.units) || unit !== null, oneKind: (linesWithoutEventQuery(scope)?.kinds.length ?? 0) === 1, withYear: windowCrossesYear(scope) };
  const title = `Loss lines with no event (${displayCount(data.total)}${shown})${unit ? ` · ${env.unitName(unit)}` : ''}`;
  return (
    <ReportCard title={title} testId="lines-without-event" help={{ eyebrow: LOSS_BREAKDOWN_EYEBROW, title: 'About loss lines with no event', sections: [{ heading: 'What it shows', text: what }] }}>
      <DataTable caption="Loss lines with no event" columns={columnsOf(env, pref, hide)} rows={data.items} getRowKey={(line) => line.lineId} pager="none" density="compact" />
    </ReportCard>
  );
}
