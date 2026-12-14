import { lazy, Suspense } from 'react';
import { useReconciliationTrend } from '@/api/v2/queries/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { useCalendarPreference } from '@/lib/dates';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { trendQuery, type AnalyticsScope } from '../model/analytics-scope';
import { dayAccountedNotice } from '../model/day-accounted-notice';
import { bucketLabel } from '../model/buckets';
import { NO_CALCULATED_PERIOD } from '../model/display';
import { residualRows, seriesOnTimeAxis, trendUnits } from '../model/series';
import { useMonthSpan } from '../hooks/use-month-span';
import { slicesLeftOutText } from '../model/slices-left-out';
import { seriesDrills } from '../model/trend-drills';
import { unaccountedTrendHelp } from '../model/unaccounted-trend-help';
import { AnalyticsCard } from './analytics-card';
import { ChartDrills } from './chart-drills';
import { ResidualTrendTable } from './residual-trend-table';

const SeriesChart = lazy(() => import('../charts/series-chart').then((m) => ({ default: m.SeriesChart })));

/** Semantic colours: unaccounted loss red, over-accounted (a data-quality flag) amber, overproduction green. */
const SERIES = [
  { key: 'unaccounted', label: 'Unaccounted', colour: 'hsl(var(--chart-danger))' },
  { key: 'overAccounted', label: 'Over-accounted', colour: 'hsl(var(--chart-warning))' },
  { key: 'overproduction', label: 'Overproduction', colour: 'hsl(var(--chart-success))' },
] as const;

export interface ResidualTrendCardProps {
  scope: AnalyticsScope;
  /** the plant accounts declared losses: the help says what its loss kinds are */
  declared?: boolean;
}

/**
 * Unaccounted and over-accounted trend (AN02): the plan-ledger residual steps of the waterfall per bucket and unit of
 * measure (server `groupBy`), so the buckets add up to the waterfall bars. The title keeps the ledger, which no band
 * field shows (page 4 ruling 4); the card's one "!" holds the incomplete totals with the slices left out (ruling 7) and
 * the days accounted as one daily total; the bars drill to reconciliation (ruling 8).
 */
export function ResidualTrendCard({ scope, declared = false }: ResidualTrendCardProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const span = useMonthSpan(scope);
  const query = useReconciliationTrend(trendQuery(scope), env.timezone);
  const data = query.data?.data;
  const help = unaccountedTrendHelp({ declared });
  const label = (key: string) => bucketLabel(key, scope.trendBy, pref, { style: 'short' });
  const drills = <ChartDrills lead="Show what is behind a bar:" items={seriesDrills(scope, SERIES.map((entry) => entry.key))} testId="trend-drills" itemTestId="trend-drill" />;
  return (
    <AnalyticsCard
      title="Unaccounted / over-accounted (plan ledger)"
      testId="pla-residual-trend"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.buckets.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      help={help}
      notices={[dayAccountedNotice(data?.dayAccounted ?? [], pref)]}
      incompleteExtra={data ? slicesLeftOutText(data.totals, pref.digits) : null}
      splitHead
    >
      {data && (
        <div className="space-y-4" data-testid="residual-trend" data-group-by={data.groupBy}>
          {trendUnits(data).map((uom, _i, units) => (
            <div key={uom ?? '-'} className="space-y-2">
              {/* with several units of measure each chart-and-table pair names its unit, as the currency headings do (UI review 4.7) */}
              {units.length > 1 && <h3 className="text-sm font-medium" data-testid="residual-uom-heading">{uom ?? 'unit unknown'}</h3>}
              <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
                <SeriesChart rows={seriesOnTimeAxis(residualRows(data, uom), scope.trendBy, pref, span)} series={SERIES} kind="bar" below={drills} />
              </Suspense>
              <ResidualTrendTable buckets={data.buckets.filter((b) => b.uom === uom)} uom={uom} grain={scope.trendBy} labelOf={label} />
            </div>
          ))}
        </div>
      )}
    </AnalyticsCard>
  );
}
