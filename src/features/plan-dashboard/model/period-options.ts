import type { ListWindow, PlanWindow } from './period-neighbours';
import { periodPath, type PeriodSection } from './period-navigation';

export type NeighbourDirection = 'newer' | 'older';

/** The steppers' words (page 10 ruling 3): ‹ the newer, › the older period of the unit in the plan, or why there is none. */
export const NEIGHBOUR_TEXT: Readonly<Record<NeighbourDirection, { name: string; none: string }>> = {
  newer: { name: 'Newer period', none: 'No newer period of this unit in the plan' },
  older: { name: 'Older period', none: 'No older period of this unit in the plan' },
};

/** Why there is no step: in the plan, or — with no plan bound (owner 10.10) — of the unit at all. */
export function noNeighbourText(direction: NeighbourDirection, inPlan: boolean): string {
  return inPlan ? NEIGHBOUR_TEXT[direction].none : `No ${direction} period of this unit`;
}

/** "Newer period: 30 Oct · Day"; the direction alone while the target is unknown. */
export function neighbourName(direction: NeighbourDirection, label: string | null): string {
  const name = NEIGHBOUR_TEXT[direction].name;
  return label ? `${name}: ${label}` : name;
}

/**
 * Another period of the plan on the same section, with every query parameter of the current address (`view`, `ledger`
 * and any deep-link context; page 10 ruling 2).
 */
export function periodSwitchHref(planId: string | null, periodId: string, section: PeriodSection, search: URLSearchParams | string): string {
  const query = new URLSearchParams(search).toString();
  return `${periodPath(planId, periodId, section)}${query ? `?${query}` : ''}`;
}

type Span = { utcStart: string; utcEnd: string };

/**
 * The shown period lies outside its plan's window `[from, to)`: it does not overlap it — a data case the server does
 * not refuse (build-tasks "Period outside its plan's window"; HDPE-TRAIN's 29 Oct period under the 17 Oct plan).
 */
export function isOutsidePlan(period: Span, plan: PlanWindow): boolean {
  return Date.parse(period.utcEnd) <= Date.parse(plan.from) || Date.parse(period.utcStart) >= Date.parse(plan.to);
}

/**
 * The window the selector and the steppers read (owner 10.10): inside the plan's window, the plan's; outside it, no
 * bound — the unit's periods by date, so the list and both steps behave alike. The server-side check stays a product
 * decision.
 */
export function periodListWindow(plan: PlanWindow, period: Span): ListWindow {
  return isOutsidePlan(period, plan) ? { from: null, to: null } : { from: plan.from, to: plan.to };
}
