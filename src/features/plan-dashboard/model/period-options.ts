import { periodPath, type PeriodSection } from './period-navigation';

export type NeighbourDirection = 'newer' | 'older';

/** The steppers' words (page 10 ruling 3): ‹ the newer, › the older period of the unit in the plan, or why there is none. */
export const NEIGHBOUR_TEXT: Readonly<Record<NeighbourDirection, { name: string; none: string }>> = {
  newer: { name: 'Newer period', none: 'No newer period of this unit in the plan' },
  older: { name: 'Older period', none: 'No older period of this unit in the plan' },
};

/** "Newer period: 30 Oct · Day"; the direction alone while the target is unknown. */
export function neighbourName(direction: NeighbourDirection, label: string | null): string {
  const name = NEIGHBOUR_TEXT[direction].name;
  return label ? `${name}: ${label}` : name;
}

/**
 * Another period of the plan on the same section, with every query parameter of the current address (`view`, `ledger`
 * and any deep-link context; page 10 ruling 2).
 */
export function periodSwitchHref(planId: string, periodId: string, section: PeriodSection, search: URLSearchParams | string): string {
  const query = new URLSearchParams(search).toString();
  return `${periodPath(planId, periodId, section)}${query ? `?${query}` : ''}`;
}

/**
 * The window the selector and the steppers read: the plan's validity widened to take in the shown period, so the list
 * always holds the period on screen and agrees with the older step (page 10 check). A period outside its plan's window
 * is a data case the server does not refuse (build-tasks "Period outside its plan's window"); inside it, the plan window.
 */
export function windowWithPeriod<T extends { from: string; to: string }>(plan: T, period: { utcStart: string; utcEnd: string }): T {
  const from = Date.parse(period.utcStart) < Date.parse(plan.from) ? period.utcStart : plan.from;
  const to = Date.parse(period.utcEnd) > Date.parse(plan.to) ? period.utcEnd : plan.to;
  return { ...plan, from, to };
}
