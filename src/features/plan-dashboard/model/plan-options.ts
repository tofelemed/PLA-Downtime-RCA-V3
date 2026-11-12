import type { PlanView } from '@/api/v2/types/plans';

/** The plan selector's neighbours of the open plan: ‹ newer and › older plan of its unit, or why there is none. */
export interface PlanNeighbours {
  newer: PlanView | null;
  older: PlanView | null;
  newerReason: string | null;
  olderReason: string | null;
}

export const NO_NEWER_PLAN = 'No newer plan for this unit';
export const NO_OLDER_PLAN = 'No older plan for this unit';

/** The filters a plan switch keeps (page 9 ruling 3); `date` belongs to the old plan's window and `tab` is gone. */
const KEPT_PARAMS = ['state', 'residual', 'view'] as const;

/** The option text of a plan: its name, followed by " · <unit>" when the plant has more than one unit (ruling 3). */
export function planOptionLabel(plan: Pick<PlanView, 'name'>, unitName: string, multiUnit: boolean): string {
  return multiUnit && unitName ? `${plan.name} · ${unitName}` : plan.name;
}

const byWindowStart = (a: PlanView, b: PlanView) => Date.parse(a.version.validFrom) - Date.parse(b.version.validFrom) || a.id.localeCompare(b.id);

/**
 * ‹ newer and › older plan of the open plan's unit, by window start (ruling 4): ordering is presentation, no figure is
 * computed. Plans of other units are never reached; a plan not among the loaded ones has no neighbours yet.
 */
export function planNeighbours(plans: readonly PlanView[], current: string | null): PlanNeighbours {
  const self = plans.find((plan) => plan.id === current);
  const ordered = self ? plans.filter((plan) => plan.version.unitId === self.version.unitId).sort(byWindowStart) : [];
  const index = self ? ordered.indexOf(self) : -1;
  const older = index > 0 ? ordered[index - 1] : null;
  const newer = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;
  return { newer, older, newerReason: newer ? null : NO_NEWER_PLAN, olderReason: older ? null : NO_OLDER_PLAN };
}

/** `/plans/:planId` with the grid's workflow, Unaccounted and revision filters of the current address. */
export function planSwitchHref(planId: string, search: URLSearchParams | string): string {
  const current = new URLSearchParams(search);
  const next = new URLSearchParams();
  for (const key of KEPT_PARAMS) {
    const value = current.get(key);
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return `/plans/${planId}${query ? `?${query}` : ''}`;
}
