import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { plantDaysOf } from '@/features/pla-analytics/model/window-range';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import type { DowntimeBundleData } from '../model/bundle-views';
import { COMPARED_METRICS } from '../model/comparison-help';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { NO_CALCULATED_PERIOD, tilesOf } from '../model/kpi-display';
import { windowNotices } from '../model/summary-notices';
import { FigureCards } from './figure-cards';
import { FigureStatus } from './figure-status';
import { CardEmpty } from './report-card';

export type WindowSide = 'previous' | 'this';

/** What one column reads from its window's bundle: the runs, the four figures and the coverage facts of its "!". */
export type WindowResponse = AnalyticsResponse<Pick<DowntimeBundleData, 'calculationRunIds' | 'summary' | 'dataCoverage' | 'calendarBasis'> & Pick<Partial<DowntimeBundleData>, 'productFilterBasis'>>;

export interface WindowColumnProps {
  side: WindowSide;
  /** the column's window and filters (the earlier one from `previousWindow`) */
  filters: DowntimeFilters;
  query: QueryLike & { refetch: () => unknown };
  response: WindowResponse | undefined;
}

const HEADINGS: Readonly<Record<WindowSide, string>> = { previous: 'Previous window', this: 'This window' };
const TILES = tilesOf(COMPARED_METRICS);
const SUMMARY = { basis: 'summary' } as const;

const hasRun = (response: WindowResponse | undefined) => (response?.data.calculationRunIds.length ?? 0) > 0;

/** The window's production days ("13 Sep – 12 Oct 2026"). */
function useWindowDays(filters: DowntimeFilters): string {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const dayStart = usePlantClockDay().dayStart;
  const days = plantDaysOf({ from: filters.from, to: filters.to }, env.timezone, dayStart);
  return formatShortDateRange(days.start, days.end, pref);
}

/**
 * The column's one head row: the heading, the earlier window's days (the chosen one's are the header's), its status when
 * it has a run, and its ONE "!" (incomplete totals, periods without a plan, state data coverage, product basis).
 */
function ColumnHead({ side, filters, response }: Omit<WindowColumnProps, 'query'>) {
  const days = useWindowDays(filters);
  const { digits, number } = useNumberFormat();
  const notices = hasRun(response) ? windowNotices({ response, approvedOnly: filters.approvedOnly, digits, count: number }) : [];
  return (
    <div className="flex min-h-6 flex-wrap items-center gap-2">
      <h3 className="text-sm font-semibold text-heading">{HEADINGS[side]}</h3>
      {side === 'previous' && <span className="text-xs text-muted-foreground" data-testid="window-days">{days}</span>}
      {response && hasRun(response) && <FigureStatus provisional={response.isProvisional} approvedOnly={filters.approvedOnly} testId="window-status" />}
      {notices.length > 0 && <WarnGlyph text={notices} testId={`window-${side}-notices`} />}
    </div>
  );
}

/** One message when nothing is calculated (ruling 16); else the four figures as KPI cards, each opening its stops. */
function ColumnFigures({ filters, response }: Omit<WindowColumnProps, 'query' | 'side'>) {
  if (!response) return null;
  if (response.coverage.ratio === 0 || !hasRun(response)) return <CardEmpty text={NO_CALCULATED_PERIOD} />;
  return <FigureCards tiles={TILES} views={response.data.summary} drillOf={(metric) => tileDrill(metric, filters, SUMMARY)} gridClass="sm:grid-cols-2" />;
}

/**
 * One window of the previous-period comparison (page 16 rulings 6–8, 14–16; owner 13 Dec 2026): "Previous window" with
 * its production days or "This window", its own status badge (none without a calculation run) and "!", then the four
 * figures as KPI cards (label, icon, value; meaning on hover; the whole card opens Stop records of this window). Each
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
