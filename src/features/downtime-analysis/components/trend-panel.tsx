import { lazy, Suspense, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartDrills } from '@/features/pla-analytics/components/chart-drills';
import { bucketLabel } from '@/features/pla-analytics/model/buckets';
import { DayAccountedNote } from '@/features/ux-kit/day-accounted-note';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useCalendarPreference } from '@/lib/dates';
import { useCausesBasis } from '../hooks/use-causes-basis';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useAsOfText } from '../hooks/use-snapshot-basis';
import { trendClasses, viewOf, type PageViews } from '../model/bundle-views';
import type { DowntimeFilters, DowntimeMetric } from '../model/downtime-filters';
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

/**
 * Trend (AN03; page 13 rulings 19–26, page 16 rulings 4, 5, 9–12): stop time or stops per plant shift / day / week /
 * month, stacked by schedule class — one series per class from the page snapshot; a class without a value draws no
 * segment. The title names the measure and the grain; on Trends it is for screen readers and the card carries the
 * measure toggle. One help button; a drill row per class; the values behind "View values"; an honest empty text.
 */
export function TrendPanel({ filters, bundle, views, status, sharedStatus = false, titleHidden = false, onMetric }: TrendPanelProps) {
  const { classes, rows, chartRows, unit, query } = useTrend(filters, bundle, views);
  const basis = useBasis(bundle, filters.approvedOnly, sharedStatus);
  const drills = classes.map((scheduleClass) => ({ key: scheduleClass, label: labelOf(SCHEDULE_CLASS_LABELS, scheduleClass), to: stopRecordsHref(filters, { scheduleClass }) }));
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
      help={trendHelp({ grain: filters.trendBy, unit, basis, onTrends: Boolean(onMetric) })}
      actions={onMetric && <MetricToggle metric={filters.metric} onChange={onMetric} />}
      emptyText={noPeriodText(bundle.data, 'No downtime in this window.')}
      isEmpty={rows.length === 0}
    >
      {/* the bundle lists the days for its crew view too; only a shift trend leaves them out */}
      {filters.trendBy === 'shift' && <DayAccountedNote days={bundle.data?.data.dayAccounted ?? []} />}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <TrendChart rows={chartRows} classes={classes} unit={unit} />
      </Suspense>
      <ChartDrills lead="Show what is behind a bar:" items={drills} testId="trend-drills" />
      <details>
        <summary className="cursor-pointer text-sm text-primary">View values</summary>
        <div className="mt-2">
          <TrendValuesTable rows={rows} classes={classes} unit={unit} grain={filters.trendBy} />
        </div>
      </details>
    </ReportCard>
  );
}
