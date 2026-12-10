import type { MasterUnitView } from '@/features/master-data/api/master-data-types';
import { UNITS } from '@/features/master-data/api/record-resource';
import { useRecordLookup } from '@/features/master-data/api/use-record-queries';
import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export const NO_UNIT = 'No unit chosen';

export interface GuideUnitOptions {
  /** "No unit chosen" (value '') first, then the plant's active units by code as "Name · CODE" */
  options: ObjectSearchOption[];
  /** what the field reads: "No unit chosen", the unit's "Name · CODE", "Loading units…" or "Unknown unit" */
  text: string;
}

/** The band's unit choices (page 43 ruling 2): the same units lookup as before, its first option clears `unitId`. */
export function useGuideUnitOptions(unitId: string): GuideUnitOptions {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const options = [{ value: '', label: NO_UNIT }, ...units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }))];
  if (!unitId) return { options, text: NO_UNIT };
  const chosen = options.find((option) => option.value === unitId)?.label;
  return { options, text: chosen ?? (units.isPending ? 'Loading units…' : 'Unknown unit') };
}
