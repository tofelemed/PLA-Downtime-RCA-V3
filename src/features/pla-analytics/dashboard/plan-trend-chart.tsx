import { lazy, Suspense } from 'react';
import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { axisSlots } from '../model/time-axis';

const PlanTrendBars = lazy(() => import('../charts/plan-trend-bars').then((m) => ({ default: m.PlanTrendBars })));

/**
 * Actual, explained by causes and not explained by a cause per step of the period, in one unit of measure (buckets are
 * the server's, in order). The axis is a time scale in the plant's short date: a step without a bucket is an empty slot.
 */
export function PlanTrendChart({ scope, buckets, uom }: { scope: AnalyticsScope; buckets: readonly ReconciliationTrendBucketView[]; uom: string }) {
  const pref = useCalendarPreference();
  const shown = new Map(buckets.filter((bucket) => bucket.uom === uom).map((bucket) => [bucket.key, bucket]));
  const rows = axisSlots([...shown.keys()], scope.trendBy, pref).map((slot) => {
    const bucket = slot.key === null ? undefined : shown.get(slot.key);
    return { label: slot.label, tick: slot.tick, gap: slot.gap, actual: bucket?.actual ?? null, explained: bucket?.explained ?? null, unexplained: bucket?.unexplained ?? null };
  });
  return (
    <div className="space-y-2" data-testid="plan-trend">
      <h3 className="text-sm font-medium">Plan trend</h3>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <PlanTrendBars rows={rows} uom={uom} />
      </Suspense>
    </div>
  );
}
