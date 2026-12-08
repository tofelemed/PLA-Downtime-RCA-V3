import type { ReactNode } from 'react';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { useRcaWindowText } from '../hooks/use-rca-window-text';
import type { DowntimeFilters } from '../model/downtime-filters';
import { formatCount, formatRatio } from '../model/kpi-display';
import { reasonStartRca } from '../model/start-rca-context';

export interface ReasonTableProps {
  groups: readonly DowntimeGroupView[];
  /** the ranking's measure: stop time in seconds or a stop count */
  unit: 's' | 'count';
  filters: DowntimeFilters;
  labelOf: (group: DowntimeGroupView) => string;
  /** true when the row opens its sub-reasons, false when it lists its stops (`barAction`) */
  drills: (group: DowntimeGroupView) => boolean;
  onChoose: (group: DowntimeGroupView) => void;
}

interface CellContext extends Omit<ReasonTableProps, 'groups'> {
  digits: DigitSystem;
  windowText: string;
}

/** What choosing the row does, in words (a derived starvation row opens the upstream unit's stops, 7.7d). */
function actionName(group: DowntimeGroupView, label: string, drills: boolean): string {
  if (group.origin) return `Open the stops of ${group.origin.unitCode} in Event Hub`;
  return drills ? `Show the sub-reasons of ${label}` : `List the stops of ${label}`;
}

/** The row's name and its keyboard path: what a click does is in its accessible name; "›" marks a reason with sub-reasons. */
function ReasonButton({ group, context }: { group: DowntimeGroupView; context: CellContext }) {
  const label = context.labelOf(group);
  const drills = context.drills(group);
  return (
    <button
      type="button"
      className="rounded-sm text-left font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid="pareto-bar"
      data-key={group.origin ? `origin:${group.origin.unitId}` : (group.key ?? '')}
      data-value={group.value}
      data-cumulative={group.cumulativeShare ?? ''}
      aria-label={actionName(group, label, drills)}
      onClick={() => context.onChoose(group)}
    >
      {label}
      {drills && <span aria-hidden="true"> ›</span>}
    </button>
  );
}

const valueHeading = (unit: ReasonTableProps['unit']) => (unit === 'count' ? 'Stops' : 'Downtime');

function figureOf(group: DowntimeGroupView, context: CellContext): ReactNode {
  return <span data-testid="pareto-value">{context.unit === 'count' ? formatCount(group.value, context.digits) : <DurationText seconds={group.value} />}</span>;
}

const cumulativeOf = (group: DowntimeGroupView, context: CellContext) => <span data-testid="pareto-cumulative">{formatRatio(group.cumulativeShare, 1, context.digits)}</span>;

/** Start investigation in link tone (UI review 3.4), for investigation writers; never on "Not coded". */
function startRcaOf(group: DowntimeGroupView, context: CellContext): ReactNode {
  const label = context.labelOf(group);
  const start = reasonStartRca(group, label, context.filters, context.windowText);
  return start ? <StartRcaLink flat context={start} label={`Start investigation for ${label}`} /> : null;
}

/** From 640 px: Reason · Downtime (Stops) · Share · Cumulative · Start investigation (page 15 ruling 10). */
function wideColumns(context: CellContext): DataTableColumn<DowntimeGroupView>[] {
  return [
    { id: 'reason', header: 'Reason', cell: (group) => <ReasonButton group={group} context={context} /> },
    { id: 'value', header: valueHeading(context.unit), align: 'right', cell: (group) => figureOf(group, context) },
    { id: 'share', header: 'Share', align: 'right', cell: (group) => formatRatio(group.share, 1, context.digits) },
    { id: 'cumulative', header: 'Cumulative', align: 'right', cell: (group) => cumulativeOf(group, context) },
    { id: 'rca', header: <span className="sr-only">Investigate</span>, headerLabel: 'Investigate', cell: (group) => startRcaOf(group, context) },
  ];
}

/** Below 640 px each reason is stacked lines (UI review X16): the reason, then its figures named by their columns, then Start investigation. */
function stackedColumns(context: CellContext): DataTableColumn<DowntimeGroupView>[] {
  const figures = (group: DowntimeGroupView) => [
    <span key="value">{valueHeading(context.unit)} {figureOf(group, context)}</span>,
    <span key="share">Share {formatRatio(group.share, 1, context.digits)}</span>,
    <span key="cumulative">Cumulative {cumulativeOf(group, context)}</span>,
  ];
  return [
    {
      id: 'reason',
      header: 'Reason',
      cell: (group) => <StackedCell testId="reason-stacked" lines={[{ parts: [<ReasonButton key="reason" group={group} context={context} />] }, { parts: figures(group), tone: 'muted', keepWhole: true }]} action={startRcaOf(group, context)} />,
    },
  ];
}

/**
 * The ranking as the shared table (page 15 rulings 10–12): every row shown, largest first, aligned figures under their
 * headings, no "Σ". A row acts as its reason button: one level down, or the stops under the chart. Figures are the
 * server's, formatted only.
 */
export function ReasonTable({ groups, ...props }: ReasonTableProps) {
  const { digits } = useCalendarPreference();
  const windowText = useRcaWindowText(props.filters);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context: CellContext = { ...props, digits, windowText };
  return (
    <DataTable
      caption="Reasons, largest first"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      rows={groups}
      getRowKey={(group) => (group.origin ? `origin:${group.origin.unitId}` : (group.key ?? 'none'))}
      pager="none"
      density="compact"
      onRowClick={props.onChoose}
      rowsHaveLink
    />
  );
}
