import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useUnitScope } from './use-unit-scope';

export interface UnitScopeFieldProps {
  /** '' = every unit */
  unitId: string;
  onChange: (unitId: string) => void;
}

/**
 * A list band's unit field (page 47 ruling 4): a search field with a dropdown, unlabelled and named "Unit" for screen
 * readers, reading "All units" or the chosen unit. The page keeps the choice in the URL (`unitId`); the server filters.
 */
export function UnitScopeField({ unitId, onChange }: UnitScopeFieldProps) {
  const scope = useUnitScope(unitId);
  return (
    <ObjectSearchSelect
      mode="single"
      label="Unit"
      allLabel={scope.text}
      options={scope.options}
      selected={unitId ? [unitId] : []}
      onChange={(next) => onChange(next[0] ?? '')}
      // the asset band's four controls fit one line from 1000 px (UI review 47.4)
      widthClass="w-56"
      testId="unit-scope"
    />
  );
}
