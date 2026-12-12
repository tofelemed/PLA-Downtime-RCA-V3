import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DayAccountedNote } from '@/features/ux-kit/day-accounted-note';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCausesBasis } from '../hooks/use-causes-basis';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { viewOf, type PageViews } from '../model/bundle-views';
import { crewHelp, NO_CREW_HINT } from '../model/crew-help';
import type { DowntimeFilters, DowntimeMetric } from '../model/downtime-filters';
import { crewReasonsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { formatCount, formatRatio } from '../model/kpi-display';
import { MetricToggle } from './metric-toggle';
import { ReportCard } from './report-card';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

export interface CrewComparisonProps {
  filters: DowntimeFilters;
  bundle: DowntimeBundleResult;
  views: PageViews;
  /** the page snapshot's status badge (the crew card is the page's first snapshot card, page 13 ruling 8) */
  status?: ReactNode;
  /** "Duration · Frequency" on the card writes `metric` (page 16 ruling 5) */
  onMetric: (metric: DowntimeMetric) => void;
}

interface CellContext {
  filters: DowntimeFilters;
  isCount: boolean;
  format: ReturnType<typeof useNumberFormat>;
}

/** A crew opens its reasons on Causes & Pareto (page 16 ruling 13); "No crew" has no filter, and says so. */
function CrewName({ group, filters }: { group: DowntimeGroupView; filters: DowntimeFilters }) {
  if (group.key === null) {
    return (
      <span>
        <span data-testid="crew-row">No crew</span>
        <span className="block text-xs text-muted-foreground">{NO_CREW_HINT}</span>
      </span>
    );
  }
  return (
    <Link to={crewReasonsHref(filters, group.key)} data-testid="crew-row" className={cn(LINK_CLASS, 'font-medium')} title="Causes & Pareto: this crew’s downtime by reason, same filters">
      {group.label ?? 'Unknown crew'}
      <ExitGlyph />
    </Link>
  );
}

const valueHeading = (isCount: boolean) => (isCount ? 'Stops' : 'Downtime');
const figureOf = (group: DowntimeGroupView, { isCount, format }: CellContext) => (isCount ? formatCount(group.value, format.digits) : <DurationText seconds={group.value} />);

/** From 640 px: Crew · Downtime (Stops) · Share · Periods. */
function wideColumns(context: CellContext): DataTableColumn<DowntimeGroupView>[] {
  return [
    { id: 'crew', header: 'Crew', cell: (group) => <CrewName group={group} filters={context.filters} /> },
    { id: 'value', header: valueHeading(context.isCount), align: 'right', nowrap: true, cell: (group) => figureOf(group, context) },
    { id: 'share', header: 'Share', align: 'right', cell: (group) => formatRatio(group.share, 1, context.format.digits) },
    { id: 'periods', header: 'Periods', align: 'right', cell: (group) => context.format.number(group.periods) },
  ];
}

/** Below 640 px each crew is stacked lines (UI review X16): the crew, then its figures named by their columns. */
function stackedColumns(context: CellContext): DataTableColumn<DowntimeGroupView>[] {
  const figures = (group: DowntimeGroupView) => [
    <span key="value">{valueHeading(context.isCount)} {figureOf(group, context)}</span>,
    <span key="share">Share {formatRatio(group.share, 1, context.format.digits)}</span>,
    <span key="periods">Periods {context.format.number(group.periods)}</span>,
  ];
  return [
    {
      id: 'crew',
      header: 'Crew',
      cell: (group) => <StackedCell testId="crew-stacked" lines={[{ parts: [<CrewName key="crew" group={group} filters={context.filters} />] }, { parts: figures(group), tone: 'muted', keepWhole: true }]} />,
    },
  ];
}

function CrewTable({ groups, ...context }: CellContext & { groups: readonly DowntimeGroupView[] }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const caption = context.isCount ? 'Stops by crew' : 'Downtime by crew';
  return <DataTable caption={caption} columns={wide ? wideColumns(context) : stackedColumns(context)} rows={groups} getRowKey={(group) => group.key ?? 'none'} pager="none" density="compact" />;
}

/** The crew view of the snapshot, its days accounted per day (4.10a, F4) and the card's query state. */
function crewViewOf(filters: DowntimeFilters, bundle: DowntimeBundleResult, views: PageViews) {
  const view = viewOf(bundle.data?.data, views.crew);
  const isCount = view ? view.unit === 'count' : filters.metric === 'frequency';
  // the previous snapshot is shown while the next loads; without the asked rows it is still loading, not empty
  const query = bundle.isPlaceholderData && !view ? { ...bundle, isLoading: true } : bundle;
  return { groups: view?.groups ?? [], days: bundle.data?.data.dayAccounted ?? [], isCount, query };
}

/**
 * Crew comparison (page 16 rulings 4–6, 9, 13, 18, 19): stop time or stops per crew of the shift instances (calendar
 * crews, D03) with the share and periods as sent, largest first. Its title is for screen readers; the card carries the
 * status badge, the measure toggle and one help button. A crew opens its reasons; "No crew" says why it has no link.
 */
export function CrewComparison({ filters, bundle, views, status, onMetric }: CrewComparisonProps) {
  const format = useNumberFormat();
  const basis = useCausesBasis(bundle.data, filters.approvedOnly);
  const { groups, days, isCount, query } = crewViewOf(filters, bundle, views);
  return (
    <ReportCard
      title="Crew comparison"
      titleHidden
      testId="crew-comparison"
      query={query}
      response={bundle.data}
      showMeta={false}
      status={status}
      approvedOnly={filters.approvedOnly}
      help={crewHelp({ basis })}
      actions={<MetricToggle metric={filters.metric} onChange={onMetric} />}
      emptyText={noPeriodText(bundle.data, 'No downtime in this window.')}
      isEmpty={groups.length === 0 && days.length === 0}
    >
      <DayAccountedNote days={days} />
      {groups.length > 0 && <CrewTable groups={groups} filters={filters} isCount={isCount} format={format} />}
    </ReportCard>
  );
}
