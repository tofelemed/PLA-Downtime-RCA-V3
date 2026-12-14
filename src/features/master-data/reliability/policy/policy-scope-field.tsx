import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import type { MasterUnitView } from '../../api/master-data-types';
import { UNITS } from '../../api/record-resource';
import { useRecordLookup } from '../../api/use-record-queries';

const WHOLE_PLANT = 'Whole plant';

export interface PolicyScopeFieldProps {
  /** '' = the plant-wide version */
  value: string;
  onChange: (unitId: string) => void;
}

/**
 * The policy scope, top right after the tabs (owner 14 Dec 2026: a page-wide filter in the header): one search field
 * named "Applies to", reading "Whole plant" or the chosen unit ("name · code"). The URL key stays `unitId`.
 */
export function PolicyScopeField({ value, onChange }: PolicyScopeFieldProps) {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const unitOptions = units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }));
  const chosen = unitOptions.find((option) => option.value === value)?.label;
  const text = chosen ?? (value ? (units.isLoading ? 'Loading units…' : 'Unknown unit') : WHOLE_PLANT);
  return (
    <ObjectSearchSelect
      mode="single"
      label="Applies to"
      widthClass="w-56"
      allLabel={text}
      options={[{ value: '', label: WHOLE_PLANT }, ...unitOptions]}
      selected={value ? [value] : []}
      onChange={(next) => onChange(next[0] ?? '')}
      testId="policy-scope"
    />
  );
}
