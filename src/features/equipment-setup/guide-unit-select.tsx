import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useGuideUnitOptions } from './use-guide-unit-options';

export interface GuideUnitSelectProps {
  unitId: string;
  onChange: (unitId: string) => void;
}

/**
 * The guide's production unit, top right in the page header (owner 14 Dec 2026: page filters top right): unlabelled and
 * named by its options; "No unit chosen" clears `unitId`.
 */
export function GuideUnitSelect({ unitId, onChange }: GuideUnitSelectProps) {
  const units = useGuideUnitOptions(unitId);
  return (
    <ObjectSearchSelect
      mode="single"
      label="Production unit"
      widthClass="sm:w-64"
      allLabel={units.text}
      options={units.options}
      selected={[unitId]}
      onChange={(next) => onChange(next[0] ?? '')}
      testId="guide-unit"
    />
  );
}
