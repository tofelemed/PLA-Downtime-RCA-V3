import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCardNotices } from '../hooks/use-card-notices';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { viewOf, type PageViews } from '../model/bundle-views';
import { crewHelp, NO_CREW_HINT } from '../model/crew-help';
import type { DowntimeFilters } from '../model/downtime-filters';
import { crewReasonsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { formatCount, formatRatio } from '../model/kpi-display';
import { ReportCard } from './report-card';

export interface CrewComparisonProps {
  filters: DowntimeFilters;
  bundle: DowntimeBundleResult;
  views: PageViews;
  /** the page snapshot's status badge (the crew card is the page's first snapshot card, page 13 ruling 8) */
  status?: ReactNode;
}

/** Only days recorded as one daily total in the window: they have no crew figures (their dates are in the "!"). */
const NO_CREW_FIGURES = 'No crew figures in this window.';

interface CellContext {
  filters: DowntimeFilters;
  isCount: boolean;
  format: ReturnType<typeof useNumberFormat>;
}

/**
 * A crew's name (page 16 ruling 13): the row's link to its reasons on Causes & Pareto, in the row's text look (the whole
 * row opens it, owner P01); "No crew" has no filter, and says why on hover.
 */
function CrewName({ group, filters }: { group: DowntimeGroupView; filters: DowntimeFilters }) {
  if (group.key === null) {
    return (
      <span data-testid="crew-row" title={NO_CREW_HINT}>
        No crew
      </span>
    );
  }
  return (
    <Link to={crewReasonsHref(filters, group.key)} data-testid="crew-row" className="text-foreground no-underline focus-visible:underline">
      {group.label ?? 'Unknown crew'}
    </Link>
  );
}

const valueHeading = (isCount: boolean) => (isCount ? 'Stops' : 'Downtime');
const figureOf = (group: DowntimeGroupView, { isCount, format }: CellContext) => (isCount ? formatCount(group.value, format.digits) : <DurationText seconds={group.value} />);

/** From 640 px: Crew · Downtime (Stops) · Share · Periods, one value per cell. */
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

/** The global table (grey header, 13 px rows): a crew's whole row opens its reasons; "No crew" rows open nothing. */
function CrewTable({ groups, ...context }: CellContext & { groups: readonly DowntimeGroupView[] }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const navigate = useNavigate();
  const caption = context.isCount ? 'Stops by crew' : 'Downtime by crew';
  const open = (group: DowntimeGroupView) => {
    if (group.key !== null) navigate(crewReasonsHref(context.filters, group.key));
  };
  return (
    <DataTable
      caption={caption}
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      rows={groups}
      getRowKey={(group) => group.key ?? 'none'}
      pager="none"
      density="compact"
      onRowClick={open}
      canActivateRow={(group) => group.key !== null}
      rowsHaveLink
    />
  );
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
 * Crew comparison (page 16 rulings 4–6, 13, 18, 19; owner 13 Dec 2026): stop time or stops per crew of the shift
 * instances (calendar crews, D03) with the share and periods as sent, largest first. One slim head: the status badge,
 * the "?" (formula only) and ONE "!" (incomplete totals, days recorded as one daily total). The measure is in the page's
 * filter row; a crew's row opens its reasons.
 */
export function CrewComparison({ filters, bundle, views, status }: CrewComparisonProps) {
  const format = useNumberFormat();
  const { groups, days, isCount, query } = crewViewOf(filters, bundle, views);
  const notices = useCardNotices({ response: bundle.data, approvedOnly: filters.approvedOnly, dayAccounted: days });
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
      help={crewHelp()}
      emptyText={days.length > 0 ? NO_CREW_FIGURES : noPeriodText(bundle.data, 'No downtime in this window.')}
      isEmpty={groups.length === 0}
      splitHead
      notices={notices}
    >
      <CrewTable groups={groups} filters={filters} isCount={isCount} format={format} />
    </ReportCard>
  );
}
