/** "code — name" of a unit or asset in the tree; just the name when the code repeats it (e.g. "EXT-Line2"). */
export function codeAndName(code: string, name: string): string {
  return code.trim().toLowerCase() === name.trim().toLowerCase() ? name : `${code} — ${name}`;
}

/** records opened from the hierarchy return to it (the band's way back, Cancel) */
export const HIERARCHY_PATH = '/master-data/hierarchy';

/** the unit pages' address: their gate decides whether unit names link and "Add unit" shows (UI review 48.3) */
export const UNITS_PATH = '/master-data/units';

/** one link look for record names in the tree and in the search results (UI review 48.5) */
export const NAME_LINK_CLASS = 'font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
