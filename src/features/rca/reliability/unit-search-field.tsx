import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { ALL_UNITS, useUnitOptions } from './use-unit-options';

export interface UnitSearchFieldProps {
  /** '' = every unit of your scope */
  value: string;
  onChange: (unitId: string) => void;
}

/**
 * The band's Units field of Recurring causes and Cause portfolio (ruling S4): a search field with a dropdown, one unit
 * or "All units" (first; emits ''), the plant's active units by code. The list loads into the field; while it loads, a
 * unit from the URL reads "Loading units…" rather than flashing "All units".
 */
export function UnitSearchField({ value, onChange }: UnitSearchFieldProps) {
  const units = useUnitOptions(value);
  return (
    <ObjectSearchSelect
      mode="single"
      label="Units"
      allLabel={value ? units.text : ALL_UNITS}
      widthClass="sm:w-56"
      options={units.options}
      selected={[value]}
      onChange={(next) => onChange(next[0] ?? '')}
      testId="reliability-units"
    />
  );
}
