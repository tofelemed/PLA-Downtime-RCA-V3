import { lazy, Suspense } from 'react';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { serverLabelTick } from '@/features/downtime-analysis/model/reason-drill';
import { DataState } from '@/features/ux-kit/data-state';
import { ChartDrills } from '../components/chart-drills';
import type { AnalyticsScope } from '../model/analytics-scope';
import { paretoDrills } from './dashboard-drills';

const DowntimeParetoBars = lazy(() => import('../charts/downtime-pareto-bars').then((m) => ({ default: m.DowntimeParetoBars })));

const reasonName = (group: DowntimeGroupView) => group.label ?? 'Not coded';
/** The axis shows the reason's code; the tooltip and the line under the chart keep the full name (UI review 39.5). */
const reasonTick = (group: DowntimeGroupView) => (group.key !== null && group.label !== null ? serverLabelTick(group.label) : reasonName(group));

export interface DowntimeParetoProps {
  scope: AnalyticsScope;
  groups: readonly DowntimeGroupView[];
  emptyText: string;
}

/**
 * The five largest unplanned stop reasons: server value as bars, server cumulative share as the line; under the chart each
 * reason opens its stops and "Not coded" the stops to code (page 39 ruling 8, page 4's drill line).
 */
export function DowntimePareto({ scope, groups, emptyText }: DowntimeParetoProps) {
  const rows = groups.map((group) => ({ name: reasonName(group), tick: reasonTick(group), value: group.value, cumulativeShare: group.cumulativeShare }));
  return (
    <div className="min-w-0 space-y-2" data-testid="downtime-pareto">
      <h3 className="text-sm font-medium">Top unplanned causes</h3>
      <DataState state={rows.length === 0 ? 'empty' : 'ready'} detail={emptyText}>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <DowntimeParetoBars rows={rows} />
        </Suspense>
        <ChartDrills lead="Show what is behind a bar:" items={paretoDrills(scope, groups)} testId="downtime-pareto-drills" itemTestId="downtime-pareto-drill" />
      </DataState>
    </div>
  );
}
