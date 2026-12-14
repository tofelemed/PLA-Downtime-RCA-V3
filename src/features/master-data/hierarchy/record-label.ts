import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** a unit or asset named as everywhere else (codeNameLabel): the name first, then the code when it differs */
export function codeAndName(code: string, name: string): string {
  return codeNameLabel({ code, name });
}

/** records opened from the hierarchy return to it (the band's way back, Cancel) */
export const HIERARCHY_PATH = '/setup/hierarchy';

/** the unit pages' address: their gate decides whether unit names link and "Add unit" shows (UI review 48.3) */
export const UNITS_PATH = '/master-data/units';

/** one link look for record names in the tree and in the search results: the rows' one weight, underline on hover only */
export const NAME_LINK_CLASS = 'underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The tree table's columns (owner 14 Dec 2026): name, code and the row's buttons from 640 px; name and buttons below.
 * The column head and every row share it, so the columns line up at every depth.
 */
export const TREE_GRID_CLASS = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-1 text-[13px] sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_15rem]';

/** A row's indent at its depth in the tree. */
export const indentOf = (level: number) => level * 16;

/** The indent of a status line (loading, empty, error) under a node's children: past their disclosure button. */
export const statusIndentOf = (level: number) => indentOf(level) + 28;
