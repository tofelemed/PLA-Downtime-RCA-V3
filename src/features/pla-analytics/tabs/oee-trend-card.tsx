import { lazy, Suspense, useState } from 'react';
import { useOeeReport } from '@/api/v2/queries/reports';
import type { OeeReportView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { useCalendarPreference } from '@/lib/dates';
import { AnalyticsCard } from '../components/analytics-card';
import { BandSelect } from '../components/band-select';
import { ChartDrills } from '../components/chart-drills';
import { ReadingsBadge } from '../components/readings-note';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { dayAccountedNotice } from '../model/day-accounted-notice';
import { inSentence, NO_CALCULATED_PERIOD, OEE_METRIC_LABELS, TREND_LABELS } from '../model/display';
import { OEE_TILE_COMPONENTS, oeeMetricOf, type OeeTileComponent } from '../model/oee-card';
import { oeeSeriesColour } from '../model/oee-colours';
import { oeeColumnOrder } from '../model/oee-column-order';
import { oeeTrendHelp } from '../model/oee-trend-help';
import { oeeRows, seriesOnTimeAxis } from '../model/series';
import { useMonthSpan } from '../hooks/use-month-span';
import { shiftRowsOnTimeAxis, shiftSeriesOf } from '../model/shift-series';
import { seriesDrills } from '../model/trend-drills';
import { TREND_POLICY_LABELS } from '../model/view-modes';

const SeriesChart = lazy(() => import('../charts/series-chart').then((module) => ({ default: module.SeriesChart })));

/** The server's OEE series in the order OEE, Availability, Performance, Quality, each in its dashboard colour. */
function oeeSeries(metrics: readonly string[]) {
  return oeeColumnOrder(metrics).map((metric) => {
    const base = metric.replace('reconciled_', '');
    return { key: metric, label: OEE_METRIC_LABELS[base] ?? metric, colour: oeeSeriesColour(metric) };
  });
}

interface TrendBodyProps {
  report: OeeReportView;
  scope: AnalyticsScope;
  /** by shift: the one figure drawn, one line per shift */
  metric: OeeTileComponent;
}

/**
 * The chart: by day, week or month the four figures as lines; by shift one line per shift for the chosen figure on a day
 * axis (owner 13 Dec 2026, round 3: dates as the axis, shifts as the series). Long day axes tick by month.
 */
function OeeTrendBody({ report, scope, metric }: TrendBodyProps) {
  const pref = useCalendarPreference();
  const span = useMonthSpan(scope);
  const series = oeeSeries(report.total.map((entry) => entry.metric));
  const drills = <ChartDrills lead="Show what is behind a line:" items={seriesDrills(scope, series.map((entry) => entry.key))} testId="trend-drills" itemTestId="trend-drill" />;
  const byShift = scope.trendBy === 'shift';
  const rows = byShift ? shiftRowsOnTimeAxis(report, oeeMetricOf(scope.policy, metric), pref) : seriesOnTimeAxis(oeeRows(report), scope.trendBy, pref, span);
  return (
    <div data-testid="oee-trend" data-group-by={report.groupBy} data-policy={report.policy}>
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <SeriesChart rows={rows} series={byShift ? shiftSeriesOf(report) : series} kind="line" ratio valuesTable labelHeader={byShift ? 'Date' : TREND_LABELS[scope.trendBy]} below={drills} />
      </Suspense>
    </div>
  );
}

/** "OEE by day": the server's policy label (the band's while it loads) and the grain; screen readers alone read it. */
const trendTitle = (report: OeeReportView | undefined, scope: AnalyticsScope) => `${report?.label ?? TREND_POLICY_LABELS[scope.policy]} by ${inSentence(TREND_LABELS[scope.trendBy])}`;

/** By shift: the one figure the shift lines draw, in the card head (OEE first); "… by shift" so it never reads as the band's OEE policy. */
function FigurePicker({ value, onChange }: { value: OeeTileComponent; onChange: (value: OeeTileComponent) => void }) {
  return <BandSelect<OeeTileComponent> id="trend-shift-metric" label="Figure" value={value} options={OEE_TILE_COMPONENTS} labelOf={(component) => `${OEE_METRIC_LABELS[component]} by shift`} onChange={onChange} />;
}

/**
 * OEE over time (page 4): one point per step of the band's grain on the band's OEE policy, on a time axis in the plant's
 * short date where a missing step breaks the line (D16). The slim head (owner 13 Dec 2026): the OEE basis badge and
 * Provisional at the start; by shift the figure picker, then the "?" (formula) and ONE "!" (incomplete totals, days with
 * daily totals only) at the end. The title repeats the band, so screen readers alone read it.
 */
export function OeeTrendCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const [metric, setMetric] = useState<OeeTileComponent>('oee');
  const trend = useOeeReport(oeeQuery(scope, scope.trendBy), env.timezone);
  const report = trend.data?.data;
  const daily = dayAccountedNotice(report?.dayAccounted ?? [], pref);
  return (
    <AnalyticsCard
      oeeBasis
      splitHead
      title={trendTitle(report, scope)}
      testId="pla-oee-trend"
      query={trend}
      response={trend.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={report?.groups.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      help={oeeTrendHelp(scope.policy)}
      badge={<ReadingsBadge report={report} />}
      notices={[daily]}
      actions={scope.trendBy === 'shift' ? <FigurePicker value={metric} onChange={setMetric} /> : undefined}
      titleHidden
    >
      {report && <OeeTrendBody report={report} scope={scope} metric={metric} />}
    </AnalyticsCard>
  );
}
