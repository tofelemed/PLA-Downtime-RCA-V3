import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

const ALL_UNITS = 'All units';

export interface UnitScope {
  /** "All units" (emits '') first, then the plant's active units "name · code" */
  options: { value: string; label: string }[];
  /** the field's words for the chosen unit, also the folded band's ("All units", "Extruder1 — HDPE Extruder 1") */
  text: string;
}

/** The unit scope of a list band (page 47 ruling 4): its options and the words for `unitId` ('' = every unit). */
export function useUnitScope(unitId: string): UnitScope {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const options = [{ value: '', label: ALL_UNITS }, ...units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }))];
  if (!unitId) return { options, text: ALL_UNITS };
  if (units.isLoading) return { options, text: 'Loading units…' };
  return { options, text: options.find((option) => option.value === unitId)?.label ?? 'Unknown unit' };
}
