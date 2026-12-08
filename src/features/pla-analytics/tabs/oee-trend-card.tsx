import { lazy, Suspense } from 'react';
import { useOeeReport } from '@/api/v2/queries/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DayAccountedNote } from '@/features/ux-kit/day-accounted-note';
import { useCalendarPreference } from '@/lib/dates';
import { AnalyticsCard } from '../components/analytics-card';
import { ChartDrills } from '../components/chart-drills';
import { ReadingsNote } from '../components/readings-note';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { inSentence, NO_CALCULATED_PERIOD, OEE_METRIC_LABELS, TREND_LABELS } from '../model/display';
import { oeeSeriesColour } from '../model/oee-colours';
import { oeeColumnOrder } from '../model/oee-column-order';
import { oeeTrendHelp } from '../model/oee-trend-help';
import { oeeRows, seriesOnTimeAxis } from '../model/series';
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

/**
 * OEE over time (page 4): one point per bucket of the band's grain on the band's OEE policy, on a time axis in the
 * plant's short date where a missing bucket breaks the line (D16). The title repeats the band, so screen readers alone
 * read it; the drill row opens what is behind Availability, Performance and Quality.
 */
export function OeeTrendCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const trend = useOeeReport(oeeQuery(scope, scope.trendBy), env.timezone);
  const report = trend.data?.data;
  const { info, help } = oeeTrendHelp(scope.policy, scope.approvedOnly);
  const series = oeeSeries(report?.total.map((entry) => entry.metric) ?? []);
  const drills = <ChartDrills lead="Show what is behind a line:" items={seriesDrills(scope, series.map((entry) => entry.key))} testId="trend-drills" itemTestId="trend-drill" />;
  return (
    <AnalyticsCard
      oeeBasis
      title={`${report?.label ?? TREND_POLICY_LABELS[scope.policy]} by ${inSentence(TREND_LABELS[scope.trendBy])}`}
      testId="pla-oee-trend"
      query={trend}
      response={trend.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={report?.groups.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      info={info}
      help={help}
      titleHidden
    >
      {report && (
        <div className="space-y-4" data-testid="oee-trend" data-group-by={report.groupBy} data-policy={report.policy}>
          <DayAccountedNote days={report.dayAccounted ?? []} />
          <ReadingsNote report={report} />
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <SeriesChart rows={seriesOnTimeAxis(oeeRows(report), scope.trendBy, pref)} series={series} kind="line" ratio valuesTable labelHeader={TREND_LABELS[scope.trendBy]} below={drills} />
          </Suspense>
        </div>
      )}
    </AnalyticsCard>
  );
}
