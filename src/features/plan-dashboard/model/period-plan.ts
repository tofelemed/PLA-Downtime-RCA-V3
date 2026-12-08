import type { PlanView } from '@/api/v2/types/plans';
import type { DataStateKind } from '@/features/ux-kit/data-state-of';

/** The plan a period is opened under, as the period page uses it: band (unit, window), foot strip (name, version). */
export interface PeriodPlan {
  name: string;
  version: number;
  unitId: string;
  unitName: string;
  /** the plan version's half-open validity `[from, to)`: the selector's list and the steps */
  from: string;
  to: string;
}

/**
 * What the period page is opened with: the period's unit and, at `/plans/:planId/periods/:periodId`, the plan. At
 * `/periods/:periodId` (a period without a plan, owner 8 Dec 2026) `plan` is null: the selector lists the unit's
 * periods with no plan bound and the foot strip names no plan.
 */
export interface PeriodScope {
  unitId: string;
  unitName: string;
  plan: PeriodPlan | null;
}

/** The loaded plan's facts for the period page; null while it loads, failed or has no version. */
export function periodPlanOf(plan: PlanView | undefined, state: DataStateKind, unitName: string): PeriodPlan | null {
  const version = state === 'ready' ? plan?.version : undefined;
  if (!plan || !version) return null;
  return { name: plan.name, version: version.version, unitId: version.unitId, unitName, from: version.validFrom, to: version.validTo };
}

/** The scope of a period opened under its plan; null while the plan loads or failed. */
export function planScopeOf(plan: PeriodPlan | null): PeriodScope | null {
  return plan ? { unitId: plan.unitId, unitName: plan.unitName, plan } : null;
}
