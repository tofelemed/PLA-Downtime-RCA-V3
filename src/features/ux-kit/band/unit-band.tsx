import type { ReactNode } from 'react';
import { ObjectSearchSelect } from './object-search-select';
import { PageBand } from './page-band';

export interface UnitBandProps {
  units: ReadonlyArray<{ value: string; label: string }>;
  unitId: string;
  onSelect: (unitId: string) => void;
  /** the band's accessible name ("Measurement uncertainty scope", "Source priority scope") */
  label: string;
  /** the unit field's test id */
  testId: string;
  /** opt-in (page 58): the band's far end, e.g. an exit link */
  end?: ReactNode;
}

/**
 * The unit band (page 38 ruling 2, shared with page 58): the unit search field, named "Unit" for screen readers, and an
 * optional far end. One control, so it does not fold below 640 px; the field is its own summary.
 */
export function UnitBand({ units, unitId, onSelect, label, testId, end }: UnitBandProps) {
  return (
    <PageBand label={label} end={end}>
      <ObjectSearchSelect
        mode="single"
        label="Unit"
        widthClass="sm:w-80"
        testId={testId}
        options={units}
        selected={unitId ? [unitId] : []}
        onChange={(next) => next[0] && onSelect(next[0])}
      />
    </PageBand>
  );
}
