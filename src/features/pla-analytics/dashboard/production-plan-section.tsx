import { lazy, Suspense, useState } from 'react';
import { useReconciliationTrend } from '@/api/v2/queries/pla-analytics';
import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { formatQuantity, QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import { SnapshotStatus } from '../components/snapshot-status';
import { trendQuery, type AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { CardLink } from './card-link';
import { dashboardBasis, productionHelp } from './dashboard-help';
import { plaHref } from './dashboard-links';
import { approvedEmptyText } from './kpi-unavailable';
import { defaultUom, totalsByUom } from './plan-tile-model';
import { PlanTiles } from './plan-tiles';
import { PlanTrendChart } from './plan-trend-chart';
import { TopLossReasons } from './top-loss-reasons';
import { UomPicker } from './uom-picker';

const OeeLossChart = lazy(() => import('../charts/oee-loss-chart').then((m) => ({ default: m.OeeLossChart })));

const NO_PLAN_TEXT = 'No planned production in this window.';

interface PlanBodyProps {
  scope: AnalyticsScope;
  buckets: readonly ReconciliationTrendBucketView[];
  total: ReconciliationTrendBucketView;
}

/** The tiles, then the plan trend beside "Where production was lost" (moved here, ruling 5) above the top loss reasons. */
function PlanBody({ scope, buckets, total }: PlanBodyProps) {
  const uom = total.uom ?? '';
  return (
    <div className="space-y-4">
      <PlanTiles scope={scope} total={total} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
        <PlanTrendChart scope={scope} buckets={buckets} uom={uom} />
        <div className="min-w-0 space-y-4">
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <OeeLossChart scope={scope} />
          </Suspense>
          <TopLossReasons scope={scope} uom={uom} />
        </div>
      </div>
    </div>
  );
}

/** The reconciliation trend of the scope and the unit of measure shown (units are never added). */
function usePlanFigures(scope: AnalyticsScope) {
  const env = useEventHubEnv();
  const query = useReconciliationTrend(trendQuery(scope), env.timezone);
  const totals = totalsByUom(query.data?.data.totals ?? []);
  const [picked, setPicked] = useState<string | null>(null);
  const uoms = totals.map((row) => row.uom ?? '');
  const uom = picked !== null && uoms.includes(picked) ? picked : defaultUom(totals);
  return { query, uoms, uom, setPicked, total: totals.find((row) => row.uom === uom), timezone: env.timezone };
}

/**
 * Production vs plan (page 39 rulings 5, 8, 12, 21; owner D22 Ask 1): plan, actual, below plan and how much of it causes
 * explain, per unit of measure, each tile drilling to its rows; the plan trend, where production was lost and the top
 * loss reasons. Approved periods only: the incomplete note says how many are left out.
 */
export function ProductionPlanSection({ scope, node }: { scope: AnalyticsScope; node: DashboardNode }) {
  const { canViewOperations } = useCapabilities();
  const pref = useCalendarPreference();
  // F10 / 4.10b: a unit's own mode, else whether any unit of the plant is declared (never a plant-wide mode read)
  const mode = useScopeDeclared(node.unitId ? [node.unitId] : []);
  const { query, uoms, uom, setPicked, total, timezone } = usePlanFigures(scope);
  const quantity = (value: string | null) => formatQuantity(value, total?.uom, QUANTITY_DIGITS, pref.digits);
  const basis = query.data ? dashboardBasis(scope, query.data.asOf, { timeZone: timezone, ...pref }) : null;
  const help = productionHelp({ total, quantity, basis, declared: mode.declared });
  const filters = uom ? <UomPicker uoms={uoms} value={uom} onChange={setPicked} /> : undefined;
  const actions = canViewOperations ? <CardLink to={plaHref(scope, '/pla-analytics/losses')} label="Production loss analysis" testId="dashboard-plan-link" /> : undefined;
  return (
    <Section framed title="Production vs plan" filters={filters} actions={actions} help={help} className="overflow-x-clip">
      <div className="space-y-4" data-testid="dashboard-plan">
        <SnapshotStatus response={query.data} approvedOnly />
        {query.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <DataState state={dataStateOf(query, { isEmpty: !total })} error={query.error} onRetry={() => query.refetch()} detail={approvedEmptyText(query.data, NO_PLAN_TEXT)}>
            {total && <PlanBody scope={scope} buckets={query.data?.data.buckets ?? []} total={total} />}
          </DataState>
        )}
      </div>
    </Section>
  );
}
