import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { dataStateOf, type DataStateKind } from '@/features/ux-kit/data-state-of';
import { useUnitNames } from '@/features/ux-kit/labels';
import { ownPlanOf } from '../model/period-navigation';
import { periodPlanOf, planScopeOf, type PeriodScope } from '../model/period-plan';
import { usePlanContext } from './use-plan-context';

type Query = { error: unknown; refetch: () => unknown };

/** What the period page needs from its address, under a plan or without one. */
export interface PeriodPageScope {
  tenantId: string | null;
  timezone: string;
  /** null while the plan or the period loads or failed */
  scope: PeriodScope | null;
  unitName: string;
  /** the load state of what the scope comes from (the plan, or the period), and its query for Retry */
  state: DataStateKind;
  query: Query;
  /** the plan of the period's own address when the route's is not it (null = `/periods/:id`); undefined when right or unknown */
  ownPlanId: string | null | undefined;
}

/**
 * The period page's scope. Under a plan (`/plans/:planId/periods/:periodId`) the plan gives the unit and window, as
 * before. Without one (`/periods/:periodId`, owner 8 Dec 2026) the period itself gives the unit and the plan is null;
 * on either route the period's own plan gives `ownPlanId` when the route's is not it (a period with a plan at `/periods/:id`,
 * a stored link under another plan or none), so each period has one page.
 */
export function usePeriodPageScope(planId: string | null, periodId: string): PeriodPageScope {
  const context = usePlanContext(planId);
  const period = useProductionPeriod(periodId || null);
  const units = useUnitNames();
  const detail = period.data?.data;
  const shared = { tenantId: context.tenantId, timezone: context.zone.timezone, ownPlanId: ownPlanOf(planId, periodId, detail) };
  if (planId) {
    const plan = periodPlanOf(context.plan.data, context.state, context.unitName);
    return { ...shared, scope: planScopeOf(plan), unitName: context.unitName, state: context.state, query: context.plan };
  }
  const state: DataStateKind = context.zone.source === 'loading' ? 'loading' : dataStateOf(period);
  const unitName = detail ? units.nameOf(detail.unitId) : 'Unit';
  return { ...shared, scope: planlessScopeOf(detail, state, unitName), unitName, state, query: period };
}

/** The scope of a period opened at `/periods/:periodId`: its own unit, no plan; null while it loads or when it has a plan. */
function planlessScopeOf(detail: { unitId: string; planId?: string | null } | undefined, state: DataStateKind, unitName: string): PeriodScope | null {
  if (state !== 'ready' || !detail || detail.planId) return null;
  return { unitId: detail.unitId, unitName, plan: null };
}
