import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { KpiTileRow } from '@/features/pla-analytics/dashboard/kpi-tile';
import { useProductionDayStart } from '@/features/pla-analytics/hooks/use-production-day-start';
import { plantDaysOf } from '@/features/pla-analytics/model/window-range';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import type { DowntimeBundleData } from '../model/bundle-views';
import { COMPARED_METRICS } from '../model/comparison-help';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { findMetric, NO_CALCULATED_PERIOD, tilesOf } from '../model/kpi-display';
import { FigureStatus } from './figure-status';
import { FigureTile } from './figure-tile';
import { CardEmpty } from './report-card';
import { SummaryNote, type OmittedClause } from './summary-note';

export type WindowSide = 'previous' | 'this';

/** What one column reads from its window's bundle: the runs, the four figures and the coverage facts of its note. */
export type WindowResponse = AnalyticsResponse<Pick<DowntimeBundleData, 'calculationRunIds' | 'summary' | 'dataCoverage' | 'calendarBasis'>>;

export interface WindowColumnProps {
  side: WindowSide;
  /** the column's window and filters (the earlier one from `previousWindow`) */
  filters: DowntimeFilters;
  query: QueryLike & { refetch: () => unknown };
  response: WindowResponse | undefined;
}

const HEADINGS: Readonly<Record<WindowSide, string>> = { previous: 'Previous window', this: 'This window' };
const TILES = tilesOf(COMPARED_METRICS);
/** The calendar basis is the Overview's and these figures are not split by class (page 16 ruling 8). */
const OMIT: readonly OmittedClause[] = ['calendar', 'unclassified'];
const SUMMARY = { basis: 'summary' } as const;

const hasRun = (response: WindowResponse | undefined) => (response?.data.calculationRunIds.length ?? 0) > 0;

/** The window's production days, in the foot strip's form ("13 Sep – 12 Oct 2026"). */
function useWindowDays(filters: DowntimeFilters): string {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { dayStart } = useProductionDayStart();
  const days = plantDaysOf({ from: filters.from, to: filters.to }, env.timezone, dayStart);
  return formatShortDateRange(days.start, days.end, pref);
}

/** The heading, the earlier window's days (the chosen one's are in the band and the foot strip), and its status when it has a run. */
function ColumnHead({ side, filters, response }: Omit<WindowColumnProps, 'query'>) {
  const days = useWindowDays(filters);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-sm font-semibold text-heading">{HEADINGS[side]}</h3>
      {side === 'previous' && <span className="text-xs text-muted-foreground" data-testid="window-days">{days}</span>}
      {response && hasRun(response) && <FigureStatus provisional={response.isProvisional} approvedOnly={filters.approvedOnly} testId="window-status" />}
    </div>
  );
}

/** One message when nothing is calculated (ruling 16); else the note of what qualifies the figures and the four tiles. */
function ColumnFigures({ filters, response }: Omit<WindowColumnProps, 'query' | 'side'>) {
  if (!response) return null;
  if (response.coverage.ratio === 0 || !hasRun(response)) return <CardEmpty text={NO_CALCULATED_PERIOD} />;
  const { summary, dataCoverage, calendarBasis } = response.data;
  return (
    <>
      <SummaryNote response={response} summary={summary} coverage={dataCoverage} calendar={calendarBasis} approvedOnly={filters.approvedOnly} omit={OMIT} />
      <KpiTileRow className="sm:grid-cols-2 xl:grid-cols-2">
        {TILES.map((tile) => (
          <FigureTile key={tile.metric} spec={tile} view={findMetric(summary, tile.metric)} drill={tileDrill(tile.metric, filters, SUMMARY)} />
        ))}
      </KpiTileRow>
    </>
  );
}

/**
 * One window of the previous-period comparison (page 16 rulings 6–8, 14–16): "Previous window" with its production days
 * or "This window"; its own status badge, none without a calculation run; one note with the coverage, the periods no
 * approved plan covers and the state data coverage; the four figures, each opening Stop records of this window. Each
 * column loads and fails on its own.
 */
export function WindowColumn({ side, filters, query, response }: WindowColumnProps) {
  return (
    <section aria-label={HEADINGS[side]} className="min-w-0 space-y-3" data-testid={`window-${side}`}>
      <ColumnHead side={side} filters={filters} response={response} />
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => query.refetch()}>
        <ColumnFigures filters={filters} response={response} />
      </DataState>
    </section>
  );
}
