import type { PlaView } from '@/features/analysis-navigation/analysis-pages';

/** Why Capacity gap (and other capacity figures) are empty on a declared plant, in plain words (UI review 5.3, 8.6). */
export const DECLARED_NOT_AVAILABLE = 'Not available: this plant declares its losses, so capacity figures are not computed';

/** The note in the scope's words (P4 follow-up 5): "this unit" when the one chosen unit declares, else the plant's. */
export function declaredNotAvailable(unitScope: boolean): string {
  return unitScope ? 'Not available: this unit declares its losses, so capacity figures are not computed' : DECLARED_NOT_AVAILABLE;
}

/**
 * Pages built on the capacity ledger, which declared mode does not compute. OEE is not one of them since the owner
 * decision of 2026-12-08: a declared unit shows OEE, labelled "from declared production" since 2026-12-12.
 */
const CAPACITY_BASED: ReadonlySet<PlaView> = new Set(['capacity']);

export function isCapacityBasedPage(view: PlaView): boolean {
  return CAPACITY_BASED.has(view);
}

/** Pages whose content depends on the accounting mode: the capacity-based ones. */
const MODE_DEPENDENT: ReadonlySet<PlaView> = CAPACITY_BASED;

/**
 * The page waits until the accounting mode is known (page 4 ruling 2, page 5 ruling 14), so a declared plant never
 * shows a capacity-based figure or sends its request while the mode loads.
 */
export function waitsForAccountingMode(view: PlaView): boolean {
  return MODE_DEPENDENT.has(view);
}

/**
 * The pages the menu offers: declared losses have no capacity ledger, so Capacity gap is left out — except
 * the page the user is on (`current`), which keeps its place so its tab shows selected (owner D16, UI review 5.2, 8.5).
 */
export function declaredPagesFor<T extends { key: string }>(pages: readonly T[], declared: boolean, current?: PlaView): T[] {
  return declared ? pages.filter((page) => page.key === current || !CAPACITY_BASED.has(page.key as PlaView)) : [...pages];
}
