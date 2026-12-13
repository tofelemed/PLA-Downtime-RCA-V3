import type { MasterUnitView } from '@/features/master-data/api/master-data-types';
import { UNITS } from '@/features/master-data/api/record-resource';
import { useRecordLookup } from '@/features/master-data/api/use-record-queries';
import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export const ALL_UNITS = 'All units';

export interface UnitOptions {
  /** "All units" (value '') first, then the plant's active units by code as "Name · CODE" */
  options: ObjectSearchOption[];
  /** what the field reads for `value`: "All units", the unit's "Name · CODE", or "Loading units…" while they load */
  text: string;
  isPending: boolean;
}

/**
 * The Units choices of the reliability band (ruling S4): one lookup the field and the band's phone summary share (one
 * request: same query key).
 */
export function useUnitOptions(value: string): UnitOptions {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const options = [{ value: '', label: ALL_UNITS }, ...units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }))];
  const chosen = value ? options.find((option) => option.value === value)?.label : ALL_UNITS;
  return { options, text: chosen ?? (units.isPending ? 'Loading units…' : ALL_UNITS), isPending: units.isPending };
}
