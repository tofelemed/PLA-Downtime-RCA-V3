import type { PlaView } from '@/features/analysis-navigation/analysis-pages';

/** Why OEE and Capacity gap are empty on a declared plant, in plain words (UI review 5.3, 8.6). */
export const DECLARED_NOT_AVAILABLE = 'Not available: this plant declares its losses, so capacity figures are not computed';

/** The note in the scope's words (P4 follow-up 5): "this unit" when the one chosen unit declares, else the plant's. */
export function declaredNotAvailable(unitScope: boolean): string {
  return unitScope ? 'Not available: this unit declares its losses, so capacity figures are not computed' : DECLARED_NOT_AVAILABLE;
}

/** Pages built on the capacity ledger and the sustained rate, which declared mode does not compute. */
const CAPACITY_BASED: ReadonlySet<PlaView> = new Set(['oee', 'capacity']);

export function isCapacityBasedPage(view: PlaView): boolean {
  return CAPACITY_BASED.has(view);
}

/** Pages whose content depends on the accounting mode: the capacity-based ones, and Trends with its OEE views. */
const MODE_DEPENDENT: ReadonlySet<PlaView> = new Set<PlaView>([...CAPACITY_BASED, 'trends']);

/**
 * The page waits until the accounting mode is known (page 4 ruling 2, page 5 ruling 14), so a declared plant never
 * shows a capacity-based figure or sends its request while the mode loads.
 */
export function waitsForAccountingMode(view: PlaView): boolean {
  return MODE_DEPENDENT.has(view);
}

/**
 * The pages the menu offers: declared losses have no capacity ledger, so OEE and Capacity gap are left out — except
 * the page the user is on (`current`), which keeps its place so its tab shows selected (owner D16, UI review 5.2, 8.5).
 */
export function declaredPagesFor<T extends { key: string }>(pages: readonly T[], declared: boolean, current?: PlaView): T[] {
  return declared ? pages.filter((page) => page.key === current || !CAPACITY_BASED.has(page.key as PlaView)) : [...pages];
}
