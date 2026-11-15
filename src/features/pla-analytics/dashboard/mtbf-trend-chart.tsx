import { lazy, Suspense } from 'react';
import { useReliabilityTrend } from '@/api/v2/queries/ops-reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { SnapshotStatus } from '../components/snapshot-status';
import { scopeBase, type AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { withGaps } from '../model/time-axis';
import { approvedEmptyText } from './kpi-unavailable';
import { FALLING_MTBF_CHIP, reliabilityScope } from './reliability-model';

const MtbfTrendLines = lazy(() => import('../charts/mtbf-trend-lines').then((m) => ({ default: m.MtbfTrendLines })));

/**
 * MTBF and mean active repair time by plant month for the selected node (the server's total series); a period under
 * 3 months shows the last 6 months. The falling flag is a warning badge (page 39 rulings 12, 14). A month the server
 * sends no row for keeps its place on the axis with no point, so the lines break there (time scale, UI review 39.5).
 */
export function MtbfTrendChart({ scope, node }: { scope: AnalyticsScope; node: DashboardNode }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const reliability = reliabilityScope(scope, node);
  const base = scopeBase(reliability.scope);
  const query = useReliabilityTrend(node.assetId ? { ...base, assetIds: [node.assetId] } : base, env.timezone);
  const total = query.data?.data.total;
  const byMonth = new Map((total?.months ?? []).map((entry) => [entry.month, entry.row]));
  const rows = withGaps([...byMonth.keys()], 'month').map(({ key }) => {
    const row = byMonth.get(key ?? '');
    return { label: monthLabelOf(key ?? '', pref.calendar, pref.digits), mtbf: row?.mtbf.value ?? null, mttr: row?.mttr.value ?? null };
  });
  // months without an MTBF or MTTR figure draw an empty frame: none with a figure is empty (UI review 39.4)
  const state = dataStateOf(query, { isEmpty: !rows.some((row) => row.mtbf !== null || row.mttr !== null) });
  return (
    <div className="min-w-0 space-y-2" data-testid="mtbf-trend">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">MTBF and mean active repair time (MTTR)</h3>
        {total?.fallingMtbf === true && (
          <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="mtbf-falling-chip">
            {FALLING_MTBF_CHIP}
          </StatusBadge>
        )}
      </div>
      <p className="text-xs text-muted-foreground" data-testid="mtbf-trend-subtitle">
        {reliability.subtitle}
      </p>
      <SnapshotStatus response={query.data} approvedOnly />
      {query.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <DataState state={state} error={query.error} onRetry={() => query.refetch()} detail={approvedEmptyText(query.data, 'No calculated periods in these months.')}>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <MtbfTrendLines rows={rows} />
          </Suspense>
        </DataState>
      )}
    </div>
  );
}
