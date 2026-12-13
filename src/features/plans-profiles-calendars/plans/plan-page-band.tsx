import { useLocation } from 'react-router-dom';
import type { PlanView } from '@/api/v2/types/plans';
import { PlanSelect } from '@/features/plan-dashboard/components/plan-select';
import { returnTargetOf, withReturnTo } from '@/features/ux-kit/page-layout';
import { FilterRow } from '../components/filter-row';
import { shownVersionOf, usePlanVersionParam } from '../hooks/use-plan-version-param';
import { VersionSelect } from './version-select';

export interface PlanPageBandProps {
  planId: string | null;
  /** the plan once loaded (the unit and the version wait for it) */
  plan: PlanView | null;
  unitName: string | null;
}

const LIST_PREFIXES = ['/planning'] as const;

/**
 * The unit and the version select. The select names the shown version and its state ("Version 1 · Approved (in force)", UI review 34.13),
 * so the row carries no state badge: the Version card's head shows it with its glyph (UI review 34.1, refining ruling 3).
 */
function VersionPart({ plan, unitName }: { plan: PlanView; unitName: string | null }) {
  const param = usePlanVersionParam(plan);
  return (
    <>
      {unitName && <span className="inline-flex h-8 items-center whitespace-nowrap px-1 text-[13px] text-muted-foreground">{unitName}</span>}
      <VersionSelect planId={plan.id} param={param} />
    </>
  );
}

/**
 * The plan page's filter row (page 34 rulings 2, 3, 16; owner P01 13 Dec 2026): page 9's plan search opening plan
 * pages (the list's `back` kept), the unit, then the version select; no ‹ › steppers, since the selects choose. One
 * summary button below 640 px, where "Version" and its number never break apart (UI review 34.2). It renders while the
 * plan loads or fails, so another plan can be chosen.
 */
export function PlanPageBand({ planId, plan, unitName }: PlanPageBandProps) {
  const { search } = useLocation();
  const back = returnTargetOf(search, LIST_PREFIXES);
  const hrefOf = (id: string) => (back ? withReturnTo(`/planning/plans/${id}`, back) : `/planning/plans/${id}`);
  const summary = plan ? `${plan.name} · Version\u00a0${shownVersionOf(plan, new URLSearchParams(search).get('version'))}` : 'Plan';
  return (
    <FilterRow label="Plan" testId="plan-band" summary={summary}>
      <PlanSelect planId={planId} planName={plan?.name ?? null} hrefOf={hrefOf} steppers={false} />
      {plan && <VersionPart plan={plan} unitName={unitName} />}
    </FilterRow>
  );
}
