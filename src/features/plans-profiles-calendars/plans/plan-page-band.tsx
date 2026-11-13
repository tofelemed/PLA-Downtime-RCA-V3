import { Link, useLocation } from 'react-router-dom';
import type { PlanView } from '@/api/v2/types/plans';
import { usePlanVersions } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { PlanSelect } from '@/features/plan-dashboard/components/plan-select';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { returnTargetOf, useReturnTo, withReturnTo } from '@/features/ux-kit/page-layout';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { shownVersionOf, usePlanVersionParam } from '../hooks/use-plan-version-param';
import { VersionSelect } from './version-select';

export interface PlanPageBandProps {
  planId: string | null;
  /** the plan once loaded (the unit, version and badge wait for it) */
  plan: PlanView | null;
  unitName: string | null;
}

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';
const EXIT = 'text-sm font-medium text-primary hover:underline';
const LIST_PREFIXES = ['/planning'] as const;

/** "Period accounting ↗" (the main exit, outlined) and "All plans ↗" (the list as left, else `/planning`). */
function PlanExits({ planId }: { planId: string | null }) {
  const list = useReturnTo('/planning', LIST_PREFIXES);
  return (
    <>
      {planId && (
        <Link to={`/plans/${planId}`} className={MAIN_EXIT} data-testid="plan-open-periods">
          Period accounting
          <ExitGlyph />
        </Link>
      )}
      <Link to={list} className={EXIT}>
        All plans
        <ExitGlyph />
      </Link>
    </>
  );
}

/** The unit, the version select and the shown version's state badge. */
function VersionPart({ plan, unitName }: { plan: PlanView; unitName: string | null }) {
  const param = usePlanVersionParam(plan);
  const history = flattenPages(usePlanVersions(plan.id).data?.pages);
  const shownState = param.shown === param.current ? plan.version.approvalState : history.find((v) => v.version === param.shown)?.approvalState;
  return (
    <>
      {unitName && <span className="inline-flex h-9 items-center whitespace-nowrap text-sm text-muted-foreground">{unitName}</span>}
      <VersionSelect planId={plan.id} param={param} />
      {shownState && (
        <span className="inline-flex h-9 items-center">
          <VersionStateBadge state={shownState} />
        </span>
      )}
    </>
  );
}

/**
 * The plan page's object band (page 34 rulings 2, 3, 16): page 9's plan selector opening plan pages (the list's `back`
 * kept), its ‹ newer / › older plan, the unit, the version select and badge, and the exits at the far end; one summary
 * button below 640 px. It renders while the plan loads or fails, so another plan can be chosen.
 */
export function PlanPageBand({ planId, plan, unitName }: PlanPageBandProps) {
  const { search } = useLocation();
  const back = returnTargetOf(search, LIST_PREFIXES);
  const hrefOf = (id: string) => (back ? withReturnTo(`/planning/plans/${id}`, back) : `/planning/plans/${id}`);
  const summary = plan ? `${plan.name} · Version ${shownVersionOf(plan, new URLSearchParams(search).get('version'))}` : 'Plan';
  return (
    <PageBand label="Plan" testId="plan-band" summary={summary} end={<PlanExits planId={planId} />}>
      <PlanSelect planId={planId} planName={plan?.name ?? null} hrefOf={hrefOf} />
      {plan && <VersionPart plan={plan} unitName={unitName} />}
    </PageBand>
  );
}
