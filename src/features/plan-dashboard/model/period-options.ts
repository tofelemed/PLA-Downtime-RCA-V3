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
