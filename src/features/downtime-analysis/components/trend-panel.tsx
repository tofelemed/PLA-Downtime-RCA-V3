import { lazy, Suspense, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DayAccountedV2View } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { bucketLabel } from '@/features/pla-analytics/model/buckets';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { DayAccountedNote } from '@/features/ux-kit/day-accounted-note';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { useCausesBasis } from '../hooks/use-causes-basis';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useAsOfText } from '../hooks/use-snapshot-basis';
import { trendClasses, viewOf, type PageViews } from '../model/bundle-views';
import type { DowntimeFilters, DowntimeMetric, ScheduleClass } from '../model/downtime-filters';
import { stopRecordsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { trendHelp, trendTitle, type TrendUnit } from '../model/trend-help';
import { trendChartRows, trendRows } from '../model/trend-rows';
import { MetricToggle } from './metric-toggle';
import { ReportCard } from './report-card';
import { TrendValuesTable } from './trend-values-table';

const TrendChart = lazy(() => import('./charts/trend-chart').then((module) => ({ default: module.TrendChart })));

export interface TrendPanelProps {
  filters: DowntimeFilters;
  bundle: DowntimeBundleResult;
  views: PageViews;
  /** the page snapshot's status badge, when the trend is the page's first snapshot card (Trends) */
  status?: ReactNode;
  /** the Downtime summary states the note, the status and the runs of the same snapshot (Overview) */
  sharedStatus?: boolean;
  /** opt-in: the views row, "By day" and the measure name the card, so its title is for screen readers (page 16 ruling 4) */
  titleHidden?: boolean;
  /** opt-in: "Duration · Frequency" in the card's actions, writing `metric` (page 16 ruling 5); the Overview's trend has none */
  onMetric?: (metric: DowntimeMetric) => void;
  /**
   * opt-in (the Overview, owner 13 Dec 2026): the chart alone in the slim card head — no "?" (the formulas are the
   * summary's), no values table, the day-accounted days as the card's one "!"
   */
  plain?: boolean;
}

/** The trend's rows: the per-class series placed by their key, days named in the plant's short form (page 13 ruling 24); the chart's on a time axis. */
function useTrend(filters: DowntimeFilters, bundle: DowntimeBundleResult, views: PageViews) {
  const pref = useCalendarPreference();
  const classes = trendClasses(filters);
  const series = classes.map((scheduleClass) => ({ scheduleClass, view: viewOf(bundle.data?.data, views.trend[scheduleClass]) }));
  const rows = trendRows(series.map(({ scheduleClass, view }) => ({ scheduleClass, groups: view?.groups ?? [] }))).map((row) =>
    row.label === row.key ? { ...row, label: bucketLabel(row.key, filters.trendBy, pref, { style: 'short' }) } : row,
  );
  const chartRows = trendChartRows(rows, filters.trendBy, pref);
  const unit: TrendUnit = series[0]?.view?.unit ?? (filters.metric === 'frequency' ? 'count' : 's');
  // the previous snapshot is shown while the next loads; without the asked series it is still loading, not empty
  const pending = Boolean(bundle.isPlaceholderData) && series.every(({ view }) => view === undefined);
  return { classes, rows, chartRows, unit, query: pending ? { ...bundle, isLoading: true } : bundle };
}

/** Where the bars come from: the summary's runs on the overview, the page's own basis where the trend leads (ruling 20). */
function useBasis(bundle: DowntimeBundleResult, approvedOnly: boolean, shared: boolean): string | null {
  const basis = useCausesBasis(bundle.data, approvedOnly);
  const asOf = useAsOfText(bundle.data);
  if (!bundle.data) return null;
  return shared ? `Same calculation runs as the Downtime summary${asOf ? ` · as of ${asOf}` : ''}.` : `${basis}. The crew comparison and Export period summary use the same snapshot.`;
}

/** The card's "?" (none on the Overview: the formulas are the summary's). */
function useHelp({ filters, bundle, sharedStatus = false, onMetric, plain = false }: TrendPanelProps, unit: TrendUnit) {
  const basis = useBasis(bundle, filters.approvedOnly, sharedStatus);
  return plain ? undefined : trendHelp({ grain: filters.trendBy, unit, basis, onTrends: Boolean(onMetric) });
}

/** P4 4.10a as one "!" line: the days accounted as one daily total have no shift or crew bar. */
function useDayAccountedNotices(days: readonly DayAccountedV2View[], shown: boolean): string[] {
  const pref = useCalendarPreference();
  if (!shown || days.length === 0) return [];
  return [`Recorded as one daily total, no shift figures: ${days.map((day) => formatShortDate(day.localDate, pref, true)).join(', ')}.`];
}

/**
 * Trend (AN03; page 13 rulings 19–26, page 16 rulings 4, 5, 9–12): stop time or stops per plant shift / day / week /
 * month, stacked by schedule class — one series per class from the page snapshot; a class without a value draws no
 * segment. The title names the measure and the grain. A bar's segment opens the stop records of its class (owner 13 Dec
 * 2026: no "Show what is behind a bar" list); the class cards of the summary are the keyboard path. On Trends the card
 * keeps its help, the measure toggle and the values behind "View values"; on the Overview (`plain`) the chart alone.
 */
export function TrendPanel(props: TrendPanelProps) {
  const { filters, bundle, views, status, sharedStatus = false, titleHidden = false, onMetric, plain = false } = props;
  const navigate = useNavigate();
  const { classes, rows, chartRows, unit, query } = useTrend(filters, bundle, views);
  const help = useHelp(props, unit);
  const shiftDays = filters.trendBy === 'shift' ? bundle.data?.data.dayAccounted ?? [] : [];
  const notices = useDayAccountedNotices(shiftDays, plain);
  const openClass = (scheduleClass: ScheduleClass) => navigate(stopRecordsHref(filters, { scheduleClass }));
  return (
    <ReportCard
      title={trendTitle(unit, filters.trendBy)}
      titleHidden={titleHidden}
      testId="downtime-trend"
      query={query}
      response={bundle.data}
      showMeta={false}
      status={status}
      sharedStatus={sharedStatus}
      approvedOnly={filters.approvedOnly}
      help={help}
      actions={onMetric && <MetricToggle metric={filters.metric} onChange={onMetric} />}
      emptyText={noPeriodText(bundle.data, 'No downtime in this window.')}
      isEmpty={rows.length === 0}
      splitHead={plain}
      notices={notices}
    >
      {/* the bundle lists the days for its crew view too; only a shift trend leaves them out */}
      {!plain && <DayAccountedNote days={shiftDays} />}
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <TrendChart rows={chartRows} classes={classes} unit={unit} grain={filters.trendBy} onBar={openClass} />
      </Suspense>
      {!plain && (
        <details>
          <summary className="cursor-pointer text-sm text-primary">View values</summary>
          <div className="mt-2">
            <TrendValuesTable rows={rows} classes={classes} unit={unit} grain={filters.trendBy} />
          </div>
        </details>
      )}
    </ReportCard>
  );
}
