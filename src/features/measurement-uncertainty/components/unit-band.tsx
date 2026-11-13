import { PageBand } from '@/features/ux-kit/band/page-band';
import { ObjectSearchSelect } from '@/features/ux-kit/band/object-search-select';

export interface UnitBandProps {
  units: ReadonlyArray<{ value: string; label: string }>;
  unitId: string;
  onSelect: (unitId: string) => void;
}

/**
 * The band (page 38 ruling 2): the unit field, named "Unit" for screen readers. One control, so it does not fold below
 * 640 px; the field is its own summary.
 */
export function UnitBand({ units, unitId, onSelect }: UnitBandProps) {
  return (
    <PageBand label="Measurement uncertainty scope">
      <ObjectSearchSelect
        mode="single"
        label="Unit"
        widthClass="sm:w-80"
        testId="budget-unit"
        options={units}
        selected={unitId ? [unitId] : []}
        onChange={(next) => next[0] && onSelect(next[0])}
      />
    </PageBand>
  );
}
