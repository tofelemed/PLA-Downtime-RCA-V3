import { lazy, Suspense, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartDrills } from '@/features/pla-analytics/components/chart-drills';
import { bucketLabel } from '@/features/pla-analytics/model/buckets';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useCalendarPreference } from '@/lib/dates';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useAsOfText, useSnapshotBasis } from '../hooks/use-snapshot-basis';
import { trendClasses, viewOf, type PageViews } from '../model/bundle-views';
import type { DowntimeFilters } from '../model/downtime-filters';
import { stopRecordsHref } from '../model/downtime-links';
import { NO_CALCULATED_PERIOD } from '../model/kpi-display';
import { trendHelp, trendTitle, type TrendUnit } from '../model/trend-help';
import { trendRows } from '../model/trend-rows';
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
}

/** The trend's rows: the per-class series placed by their key, days named in the plant's short form (page 13 ruling 24). */
function useTrend(filters: DowntimeFilters, bundle: DowntimeBundleResult, views: PageViews) {
  const pref = useCalendarPreference();
  const classes = trendClasses(filters);
  const series = classes.map((scheduleClass) => ({ scheduleClass, view: viewOf(bundle.data?.data, views.trend[scheduleClass]) }));
  const rows = trendRows(series.map(({ scheduleClass, view }) => ({ scheduleClass, groups: view?.groups ?? [] }))).map((row) =>
    row.label === row.key ? { ...row, label: bucketLabel(row.key, filters.trendBy, pref, { style: 'short' }) } : row,
  );
  const unit: TrendUnit = series[0]?.view?.unit ?? (filters.metric === 'frequency' ? 'count' : 's');
  return { classes, rows, unit };
}

/** Where the bars come from: the summary's runs on the overview, the page's own basis where the trend leads (ruling 20). */
function useBasis(bundle: DowntimeBundleResult, approvedOnly: boolean, shared: boolean): string | null {
  const basis = useSnapshotBasis(bundle.data, approvedOnly);
  const asOf = useAsOfText(bundle.data);
  if (!bundle.data) return null;
  return shared ? `Same calculation runs as the Downtime summary${asOf ? ` · as of ${asOf}` : ''}.` : `${basis}.`;
}

/**
 * Trend (AN03; page 13 rulings 19–26): stop time or stops per plant shift / day / week / month, stacked by schedule
 * class — one series per class from the page snapshot, drawn as today. The title names the measure and the grain;
 * one help button; a drill row per class; the values behind "View values"; an honest empty text.
 */
export function TrendPanel({ filters, bundle, views, status, sharedStatus = false }: TrendPanelProps) {
  const { classes, rows, unit } = useTrend(filters, bundle, views);
  const basis = useBasis(bundle, filters.approvedOnly, sharedStatus);
  const title = trendTitle(unit, filters.trendBy);
  const drills = classes.map((scheduleClass) => ({ key: scheduleClass, label: labelOf(SCHEDULE_CLASS_LABELS, scheduleClass), to: stopRecordsHref(filters, { scheduleClass }) }));
  return (
    <ReportCard
      title={title}
      testId="downtime-trend"
      query={bundle}
      response={bundle.data}
      showMeta={false}
      status={status}
      sharedStatus={sharedStatus}
      approvedOnly={filters.approvedOnly}
      help={trendHelp({ grain: filters.trendBy, unit, basis })}
      emptyText={bundle.data?.coverage.ratio === 0 ? NO_CALCULATED_PERIOD : 'No downtime in this window.'}
      isEmpty={rows.length === 0}
    >
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <TrendChart rows={rows} classes={classes} unit={unit} />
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
