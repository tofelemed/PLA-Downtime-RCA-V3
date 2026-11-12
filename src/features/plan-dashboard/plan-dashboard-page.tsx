import { useNavigate, useParams } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { DataState } from '@/features/ux-kit/data-state';
import type { DataStateKind } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { PeriodGrid, type PeriodOpen } from './components/period-grid';
import { PlanBand } from './components/plan-band';
import { PlanSummary } from './components/plan-summary';
import { usePlanContext } from './hooks/use-plan-context';
import { gridRowHref } from './model/period-grid-params';
import { periodGridTitle } from './model/period-title';

type PlanQuery = ReturnType<typeof usePlanContext>['plan'];

/** Shown only when the server answers 404: the plan exists in v1 only (page 9 ruling 5). */
const NO_VERSION_DETAIL = 'This plan has no versioned plan yet. Create it under Production › Plans to account its periods.';

/** The plan while it loads or after it failed: Retry on every error, the "no versioned plan" detail only for a 404. */
function PlanLoadState({ plan, state }: { plan: PlanQuery; state: DataStateKind }) {
  const notFound = plan.error instanceof V2ApiError && plan.error.status === 404;
  return <DataState state={state === 'ready' ? 'loading' : state} error={notFound ? undefined : plan.error} detail={notFound ? NO_VERSION_DETAIL : undefined} onRetry={() => void plan.refetch()} />;
}

/**
 * `/plans/:planId` — Period accounting of one plan (page 9): the eyebrow and title, the band (plan selector, version,
 * the grid's filters, exits), the paged grid of its production periods with the server's figures (a row opens the
 * period at `/plans/:planId/periods/:periodId`) and the foot strip. The browser tab keeps the plan's name. Opening it
 * never writes; every command is a user action.
 */
export function PlanDashboardPage() {
  const { planId = '' } = useParams();
  const navigate = useNavigate();
  const { tenantId, zone, plan, state, unitName } = usePlanContext(planId || null);
  useDocumentTitle(periodGridTitle(plan.data?.name));
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to open its plans." />;
  const data = state === 'ready' ? (plan.data ?? null) : null;
  const open = (row: PeriodSummaryView, { view, gridSearch }: PeriodOpen) => navigate(gridRowHref(planId, row.periodId, view), { state: { gridSearch } });
  return (
    <Page width="wide">
      <div className="space-y-6" data-testid="plan-dashboard-v2">
        <PageHeader eyebrow="Production loss analysis" title="Period accounting" breadcrumbs={false} documentTitle={false} />
        <PlanBand planId={planId} plan={data} unitName={unitName} timezone={zone.timezone} />
        {data ? (
          <>
            <PeriodGrid unitId={data.version.unitId} from={data.version.validFrom} to={data.version.validTo} timezone={zone.timezone} generated={data.version.periodsGeneratedAt !== null} onOpen={open} />
            <PlanSummary plan={data} timezone={zone.timezone} />
          </>
        ) : (
          <PlanLoadState plan={plan} state={state} />
        )}
      </div>
    </Page>
  );
}
