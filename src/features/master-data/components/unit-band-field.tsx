import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface UnitBandFieldProps {
  /** the band's accessible name, e.g. "Policy scope" */
  bandLabel: string;
  /** the field's accessible name ("Applies to", "Unit") */
  label: string;
  /** '' = the "all" choice, or nothing chosen */
  value: string;
  onChange: (unitId: string) => void;
  /** the "all" choice that emits '' ("Whole plant", "All units"); without it the field reads "Choose a unit" and opens on focus while empty */
  allLabel?: string;
  testId?: string;
}

const CHOOSE = 'Choose a unit';

/**
 * A page band whose one field is the unit scope (page 51 ruling 3): the shared single-choice search field, unlabelled
 * and named by its options, over the plant's active units ("name · code"). A band with one control never folds: below
 * 640 px the field takes the full width (UI review 51.3). The URL key stays the page's own (`unitId`).
 */
export function UnitBandField({ bandLabel, label, value, onChange, allLabel, testId }: UnitBandFieldProps) {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const unitOptions = units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }));
  const options = allLabel ? [{ value: '', label: allLabel }, ...unitOptions] : unitOptions;
  const chosen = unitOptions.find((option) => option.value === value)?.label;
  const text = chosen ?? (value ? (units.isLoading ? 'Loading units…' : 'Unknown unit') : (allLabel ?? CHOOSE));
  return (
    <PageBand label={bandLabel} testId={testId}>
      <ObjectSearchSelect
        mode="single"
        label={label}
        widthClass="w-full sm:w-80"
        allLabel={text}
        options={options}
        selected={value ? [value] : []}
        onChange={(next) => onChange(next[0] ?? '')}
        openOnFocus={!allLabel && !value}
        testId={testId ? `${testId}-unit` : undefined}
      />
    </PageBand>
  );
}
