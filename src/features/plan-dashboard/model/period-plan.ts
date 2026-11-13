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

/** The loaded plan's facts for the period page; null while it loads, failed or has no version. */
export function periodPlanOf(plan: PlanView | undefined, state: DataStateKind, unitName: string): PeriodPlan | null {
  const version = state === 'ready' ? plan?.version : undefined;
  if (!plan || !version) return null;
  return { name: plan.name, version: version.version, unitId: version.unitId, unitName, from: version.validFrom, to: version.validTo };
}
