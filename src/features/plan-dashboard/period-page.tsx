import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import type { DataStateKind } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { PeriodDetail } from './components/period-detail';
import { usePeriodTitle } from './hooks/use-period-title';
import { usePlanContext } from './hooks/use-plan-context';
import { isPeriodSection, periodPath, QUALITY_ONLY_SECTION } from './model/period-navigation';
import { periodPlanOf } from './model/period-plan';

type PlanQuery = ReturnType<typeof usePlanContext>['plan'];

/** The plan while it loads or after it failed: every error offers Retry (page 10 ruling 7). */
function PlanLoadState({ plan, state }: { plan: PlanQuery; state: DataStateKind }) {
  return <DataState state={state === 'ready' ? 'empty' : state} error={plan.error} onRetry={() => void plan.refetch()} />;
}

/**
 * `/plans/:planId/periods/:periodId` — one period's accounting workspace as its own page (page 10): the eyebrow and
 * title, the band (period selector, steps, unit, revision and ledger, exits), the workflow strip, the tabs and the
 * foot strip. The browser tab keeps the period ("HDPE Extruder 1 — 29 Oct 2026 · Day"). A disposition writer without
 * the analysis screens (an operator) is sent to Actuals & quality, the one section they reach.
 */
export function PeriodPage() {
  const params = useParams();
  const planId = params.planId ?? '';
  const periodId = params.periodId ?? '';
  const section = params['*'] ?? '';
  const location = useLocation();
  const { canViewAnalysis } = useCapabilities();
  const { tenantId, zone, plan, state, unitName } = usePlanContext(planId || null);
  useDocumentTitle(usePeriodTitle(periodId || null, unitName, 'Production period'));
  if (!isPeriodSection(section)) return <Navigate to={`${periodPath(planId, periodId)}${location.search}`} state={location.state} replace />;
  if (!canViewAnalysis && section !== QUALITY_ONLY_SECTION) return <Navigate to={`${periodPath(planId, periodId, QUALITY_ONLY_SECTION)}${location.search}`} state={location.state} replace />;
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to open its plans." />;
  return (
    <Page width="wide">
      <div className="space-y-6" data-testid="plan-dashboard-v2">
        <PageHeader eyebrow="Production loss analysis" title="Production period" breadcrumbs={false} documentTitle={false} />
        <PeriodDetail key={periodId} planId={planId} periodId={periodId} section={section} timezone={zone.timezone} plan={periodPlanOf(plan.data, state, unitName)} planState={<PlanLoadState plan={plan} state={state} />} />
      </div>
    </Page>
  );
}
