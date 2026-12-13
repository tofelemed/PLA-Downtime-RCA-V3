import type { LossStatementRowView } from '@/api/v2/types/loss-statement';

type Period = LossStatementRowView;

export interface UnitGroup {
  unitId: string;
  name: string;
  /** how many period columns the unit heading spans */
  count: number;
}

/** The periods with each unit's together, units in the order they first appear, shifts in their own order. */
export function orderByUnit(periods: readonly Period[]): Period[] {
  const units = [...new Set(periods.map((period) => period.unitId))];
  return units.flatMap((unitId) => periods.filter((period) => period.unitId === unitId));
}

/** The unit headings over runs of periods of one unit (periods ordered by `orderByUnit`). */
export function unitGroups(periods: readonly Period[]): UnitGroup[] {
  const groups: UnitGroup[] = [];
  for (const period of periods) {
    const last = groups[groups.length - 1];
    if (last && last.unitId === period.unitId) last.count += 1;
    else groups.push({ unitId: period.unitId, name: period.unitName ?? 'Unit', count: 1 });
  }
  return groups;
}
