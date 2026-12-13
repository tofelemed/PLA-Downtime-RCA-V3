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
import type { ReasonParts } from '../model/reason-parts';
import { reasonStartRca } from '../model/start-rca-context';

export interface ReasonTableProps {
  groups: readonly DowntimeGroupView[];
  /** the ranking's measure: stop time in seconds or a stop count */
  unit: 's' | 'count';
  filters: DowntimeFilters;
  /** the full label ("Name · CODE"): the row's accessible action and the investigation's reason */
  labelOf: (group: DowntimeGroupView) => string;
  /** the name and the code, each in its own column */
  partsOf: (group: DowntimeGroupView) => ReasonParts;
  /** true when the row opens its sub-reasons, false when it lists its stops (`barAction`) */
  drills: (group: DowntimeGroupView) => boolean;
  onChoose: (group: DowntimeGroupView) => void;
}

interface CellContext extends Omit<ReasonTableProps, 'groups'> {
  digits: DigitSystem;
  windowText: string;
}

/** The row's name in the plain table text (owner 13 Dec 2026: the whole row opens, no link look); the button is the keyboard path. */
const NAME_CLASS = 'rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** What choosing the row does, in words (a derived starvation row opens the upstream unit's stops, 7.7d). */
function actionName(group: DowntimeGroupView, label: string, drills: boolean): string {
  if (group.origin) return `Open the stops of ${group.origin.unitCode} in Event Hub`;
  return drills ? `Show the sub-reasons of ${label}` : `List the stops of ${label}`;
}

/** The row's name: what a click does is its accessible name; "›" marks a reason with sub-reasons. */
function ReasonButton({ group, context }: { group: DowntimeGroupView; context: CellContext }) {
  const drills = context.drills(group);
  return (
    <button
      type="button"
      className={NAME_CLASS}
      data-testid="pareto-bar"
      data-key={group.origin ? `origin:${group.origin.unitId}` : (group.key ?? '')}
      data-value={group.value}
      data-cumulative={group.cumulativeShare ?? ''}
      aria-label={actionName(group, context.labelOf(group), drills)}
      onClick={() => context.onChoose(group)}
    >
      {context.partsOf(group).name}
      {drills && <span aria-hidden="true"> ›</span>}
    </button>
  );
}

const valueHeading = (unit: ReasonTableProps['unit']) => (unit === 'count' ? 'Stops' : 'Downtime');

function figureOf(group: DowntimeGroupView, context: CellContext): ReactNode {
  return <span data-testid="pareto-value">{context.unit === 'count' ? formatCount(group.value, context.digits) : <DurationText seconds={group.value} />}</span>;
}

const cumulativeOf = (group: DowntimeGroupView, context: CellContext) => <span data-testid="pareto-cumulative">{formatRatio(group.cumulativeShare, 1, context.digits)}</span>;

/** Start investigation for investigation writers; never on "Not coded". */
function startRcaOf(group: DowntimeGroupView, context: CellContext): ReactNode {
  const label = context.labelOf(group);
  const start = reasonStartRca(group, label, context.filters, context.windowText);
  return start ? <StartRcaLink flat context={start} label={`Start investigation for ${label}`} /> : null;
}

/** From 640 px: Reason · Code (when any row has one) · Downtime (Stops) · Share · Cumulative · Start investigation. */
function wideColumns(context: CellContext, withCode: boolean): DataTableColumn<DowntimeGroupView>[] {
  return [
    { id: 'reason', header: 'Reason', cell: (group) => <ReasonButton group={group} context={context} /> },
    ...(withCode ? [{ id: 'code', header: 'Code', nowrap: true, cell: (group: DowntimeGroupView) => context.partsOf(group).code ?? '' }] : []),
    { id: 'value', header: valueHeading(context.unit), align: 'right', nowrap: true, cell: (group) => figureOf(group, context) },
    { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (group) => formatRatio(group.share, 1, context.digits) },
    { id: 'cumulative', header: 'Cumulative', align: 'right', nowrap: true, cell: (group) => cumulativeOf(group, context) },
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
 * The ranking as the global table (owner 13 Dec 2026): every row, largest first, one value per cell (the name and its
 * code apart), the whole row choosing its reason — one level down, or the stops under the chart. It carries what the
 * bars do not: every row past the ten drawn, the code, share, cumulative share and Start investigation. Figures are the
 * server's, formatted only.
 */
export function ReasonTable({ groups, ...props }: ReasonTableProps) {
  const { digits } = useCalendarPreference();
  const windowText = useRcaWindowText(props.filters);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context: CellContext = { ...props, digits, windowText };
  const withCode = groups.some((group) => props.partsOf(group).code !== null);
  return (
    <DataTable
      caption="Reasons, largest first"
      columns={wide ? wideColumns(context, withCode) : stackedColumns(context)}
      rows={groups}
      getRowKey={(group) => (group.origin ? `origin:${group.origin.unitId}` : (group.key ?? 'none'))}
      pager="none"
      density="compact"
      onRowClick={props.onChoose}
      rowsHaveLink
    />
  );
}
