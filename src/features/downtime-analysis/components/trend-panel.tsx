import { lazy, Suspense, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { bucketLabel } from '@/features/pla-analytics/model/buckets';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { useCalendarPreference } from '@/lib/dates';
import { useCardNotices } from '../hooks/use-card-notices';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { trendClasses, viewOf, type PageViews } from '../model/bundle-views';
import type { DowntimeFilters, ScheduleClass } from '../model/downtime-filters';
import { stopRecordsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { shiftLinesOf, shiftRowsOf } from '../model/shift-trend';
import { trendHelp, trendTitle, type TrendUnit } from '../model/trend-help';
import { trendChartRows, trendRows, type TrendRow } from '../model/trend-rows';
import { trendSpan } from '../model/trend-span';
import { ReportCard } from './report-card';

const TrendChart = lazy(() => import('./charts/trend-chart').then((module) => ({ default: module.TrendChart })));
const ShiftTrendChart = lazy(() => import('./charts/shift-trend-chart').then((module) => ({ default: module.ShiftTrendChart })));

export interface TrendPanelProps {
  filters: DowntimeFilters;
  bundle: DowntimeBundleResult;
  views: PageViews;
  /** the page snapshot's status badge, when the trend is the page's first snapshot card (Trends) */
  status?: ReactNode;
  /** the Downtime summary states the incomplete totals and the status of the same snapshot (Overview) */
  sharedStatus?: boolean;
  /** opt-in: the views row, "Trend by" and the measure name the card, so its title is for screen readers (page 16 ruling 4) */
  titleHidden?: boolean;
  /**
   * opt-in (Trends, owner 13 Dec 2026): by shift, one line per shift for this schedule class on a day axis (the PLA
   * by-shift ruling); without it (the Overview) a shift trend stays stacked bars
   */
  shiftClass?: ScheduleClass;
  /** opt-in (the Overview): the chart alone — no "?" (the formulas are the summary's) */
  plain?: boolean;
}

/** The trend's rows: the per-class series placed by their key, buckets named in the plant's short form (page 13 ruling 24). */
function useTrend(filters: DowntimeFilters, bundle: DowntimeBundleResult, views: PageViews) {
  const pref = useCalendarPreference();
  const classes = trendClasses(filters);
  const series = classes.map((scheduleClass) => ({ scheduleClass, view: viewOf(bundle.data?.data, views.trend[scheduleClass]) }));
  const rows = trendRows(series.map(({ scheduleClass, view }) => ({ scheduleClass, groups: view?.groups ?? [] }))).map((row) =>
    row.label === row.key ? { ...row, label: bucketLabel(row.key, filters.trendBy, pref, { style: 'short' }) } : row,
  );
  const unit: TrendUnit = series[0]?.view?.unit ?? (filters.metric === 'frequency' ? 'count' : 's');
  // the previous snapshot is shown while the next loads; without the asked series it is still loading, not empty
  const pending = Boolean(bundle.isPlaceholderData) && series.every(({ view }) => view === undefined);
  return { classes, rows, unit, query: pending ? { ...bundle, isLoading: true } : bundle };
}

interface ChartProps {
  filters: DowntimeFilters;
  rows: readonly TrendRow[];
  classes: readonly ScheduleClass[];
  unit: TrendUnit;
  shiftClass?: ScheduleClass;
}

/**
 * The drawing: by shift on Trends one line per shift for the chosen class; else stacked bars on a time axis that runs
 * over the whole window for a day or month trend (a step without figures is an empty slot). A bar segment opens its class's stops.
 */
function TrendDrawing({ filters, rows, classes, unit, shiftClass }: ChartProps) {
  const pref = useCalendarPreference();
  const env = useEventHubEnv();
  const { dayStart } = usePlantClockDay();
  const navigate = useNavigate();
  if (filters.trendBy === 'shift' && shiftClass) {
    return <ShiftTrendChart rows={shiftRowsOf(rows, shiftClass, pref)} lines={shiftLinesOf(rows)} scheduleClass={shiftClass} unit={unit} />;
  }
  const span = trendSpan(filters, filters.trendBy, { timeZone: env.timezone, dayStart, gregorian: pref.calendar !== 'persian' });
  const openClass = (scheduleClass: ScheduleClass) => navigate(stopRecordsHref(filters, { scheduleClass }));
  return <TrendChart rows={trendChartRows(rows, filters.trendBy, pref, span)} classes={classes} unit={unit} grain={filters.trendBy} onBar={openClass} />;
}

/**
 * Trend (AN03; page 13 rulings 19–26, page 16 rulings 4, 9–12; owner 13 Dec 2026): stop time or stops per plant shift /
 * day / week / month, stacked by schedule class — one series per class from the page snapshot; a class without a value
 * draws no segment. One slim head: the status badge at the start; the "?" (formula only, not on the Overview) and ONE
 * "!" (incomplete totals, days recorded as one daily total) at the end. No values table: the tooltip holds every value.
 */
export function TrendPanel(props: TrendPanelProps) {
  const { filters, bundle, views, status, sharedStatus = false, titleHidden = false, shiftClass, plain = false } = props;
  const { classes, rows, unit, query } = useTrend(filters, bundle, views);
  const dayAccounted = filters.trendBy === 'shift' ? bundle.data?.data.dayAccounted ?? [] : [];
  const notices = useCardNotices({ response: bundle.data, approvedOnly: filters.approvedOnly, dayAccounted, sharedStatus });
  return (
    <ReportCard
      title={trendTitle(unit, filters.trendBy)}
      titleHidden={titleHidden}
      testId="downtime-trend"
      query={query}
      response={bundle.data}
      showMeta={false}
      status={status}
      approvedOnly={filters.approvedOnly}
      help={plain ? undefined : trendHelp({ grain: filters.trendBy, unit })}
      emptyText={noPeriodText(bundle.data, 'No downtime in this window.')}
      isEmpty={rows.length === 0}
      splitHead
      notices={notices}
    >
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <TrendDrawing filters={filters} rows={rows} classes={classes} unit={unit} shiftClass={shiftClass} />
      </Suspense>
    </ReportCard>
  );
}
