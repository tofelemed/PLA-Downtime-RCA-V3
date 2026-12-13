/** The register's own address (owner P02 D1): the sidebar's Period accounting. */
export const REGISTER_PATH = '/period-accounting';

/** The old period grid's filters that keep their meaning on the register (`date` has no field here any more). */
const KEPT_GRID_PARAMS = ['state', 'residual', 'view'] as const;

/**
 * `/plans/:planId` (the old period grid of one plan) as the register filtered to that plan (owner P02 D1): its workflow,
 * Unaccounted and revision filters kept, its typed "Go to date" dropped (the window is the plan's), the hash kept.
 */
export function planRegisterHref(planId: string, search = '', hash = ''): string {
  const from = new URLSearchParams(search);
  const next = new URLSearchParams({ plan: planId });
  for (const key of KEPT_GRID_PARAMS) {
    const value = from.get(key);
    if (value) next.set(key, value);
  }
  return `${REGISTER_PATH}?${next.toString()}${hash}`;
}
