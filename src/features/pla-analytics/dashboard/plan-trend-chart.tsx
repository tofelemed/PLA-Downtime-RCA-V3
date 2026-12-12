import { lazy, Suspense } from 'react';
import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCalendarPreference, zonedParts } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { axisSlots, type AxisSpan } from '../model/time-axis';

const PlanTrendBars = lazy(() => import('../charts/plan-trend-bars').then((m) => ({ default: m.PlanTrendBars })));

/** A month axis runs over the whole window (a 1-year window reads as its months, owner P01); other grains as the data. */
function windowSpan(scope: AnalyticsScope, timeZone: string, gregorian: boolean): AxisSpan | undefined {
  if (scope.trendBy !== 'month' || !gregorian) return undefined;
  const month = (instant: number) => {
    const parts = zonedParts(new Date(instant), timeZone);
    return `${parts.year}-${parts.month.padStart(2, '0')}`;
  };
  return { first: month(Date.parse(scope.from)), last: month(Date.parse(scope.to) - 1) };
}

/**
 * Actual, explained by causes and not explained by a cause per step of the period, in one unit of measure (buckets are
 * the server's, in order). The axis is a time scale in the plant's short date: a step without a bucket is an empty slot.
 */
export function PlanTrendChart({ scope, buckets, uom }: { scope: AnalyticsScope; buckets: readonly ReconciliationTrendBucketView[]; uom: string }) {
  const pref = useCalendarPreference();
  const env = useEventHubEnv();
  const span = windowSpan(scope, env.timezone, pref.calendar !== 'persian');
  const shown = new Map(buckets.filter((bucket) => bucket.uom === uom).map((bucket) => [bucket.key, bucket]));
  const rows = axisSlots([...shown.keys()], scope.trendBy, pref, span).map((slot) => {
    const bucket = slot.key === null ? undefined : shown.get(slot.key);
    return { label: slot.label, tick: slot.tick, gap: slot.gap, actual: bucket?.actual ?? null, explained: bucket?.explained ?? null, unexplained: bucket?.unexplained ?? null };
  });
  return (
    <div data-testid="plan-trend">
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <PlanTrendBars rows={rows} uom={uom} grain={scope.trendBy} />
      </Suspense>
    </div>
  );
}
