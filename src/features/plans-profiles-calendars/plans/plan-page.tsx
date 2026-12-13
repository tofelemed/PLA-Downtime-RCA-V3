import { useParams } from 'react-router-dom';
import { usePlan } from '@/api/v2/queries/period-overview';
import { V2ApiError } from '@/api/v2/errors';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { usePlansListHref } from '../hooks/use-plans-list-href';
import { DeclaredTargetNote } from './declared-target-note';
import { PlanDetail } from './plan-detail';
import { PlanExits } from './plan-page-actions';
import { PlanPageBand } from './plan-page-band';

type PlanQuery = ReturnType<typeof usePlan>;

const NOT_IN_PLANT = 'This plan is not in this plant.';

/** The plan while it loads or after it failed: Retry on every error, the not-found line for a 404 (ruling 16). */
function PlanLoadState({ plan }: { plan: PlanQuery }) {
  const notFound = plan.error instanceof V2ApiError && plan.error.status === 404;
  if (notFound) return <DataState state="empty" detail={NOT_IN_PLANT} />;
  const state = dataStateOf(plan);
  return <DataState state={state === 'ready' ? 'loading' : state} error={plan.error} onRetry={() => void plan.refetch()} />;
}

/**
 * `/planning/plans/:planId` (page 34; owner P01 13 Dec 2026): the parent link "Plans", the title with the declared-unit
 * "!" when it applies, "Period accounting" and "All plans" at the top right; the filter row (plan, unit, version) that
 * renders while the plan loads or fails; then the cards — Version, Periods and Approval (the current open version
 * only), Version history. The browser tab reads "<plan> · plan".
 */
export function PlanPage() {
  const { planId = null } = useParams();
  const plan = usePlan(planId);
  const refs = usePlanningRefs();
  const data = plan.data ?? null;
  const list = usePlansListHref();
  useDocumentTitle(data ? `${data.name} · plan` : 'Daily operations · Plan');
  return (
    <Page>
      <PageHeader
        parent={{ to: list, label: 'Plans' }}
        title="Plan"
        titleAside={data && <DeclaredTargetNote unitId={data.version.unitId} />}
        actions={<PlanExits planId={planId} />}
        documentTitle={false}
      />
      <PlanPageBand planId={planId} plan={data} unitName={data ? refs.unitName(data.version.unitId) : null} />
      {data ? <PlanDetail plan={data} refs={refs} /> : <PlanLoadState plan={plan} />}
    </Page>
  );
}
