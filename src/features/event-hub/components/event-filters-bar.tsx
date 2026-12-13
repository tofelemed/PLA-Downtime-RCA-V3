import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { CODING_STATE_LABELS, labelOf, PHYSICAL_TYPE_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { CODING_STATES, PHYSICAL_TYPES, SCHEDULE_CLASSES, type ArrayFilter, type EventFilterState } from '../model/event-filters';
import { useAssetOptions } from '../hooks/use-asset-options';
import { useEventHubEnv } from '../use-event-hub-env';
import { MultiCheckSelect, type CheckOption } from './multi-check-select';
import { OpenSelect } from './open-select';

export interface EventFilterLineProps {
  filters: EventFilterState;
  onChange: (next: EventFilterState) => void;
}

const optionsOf = (values: readonly string[], labels: Readonly<Record<string, string>>): CheckOption[] =>
  values.map((value) => ({ value, label: labelOf(labels, value) }));

interface FilterSpec {
  field: ArrayFilter;
  /** the accessible name ("Kind: All kinds") */
  label: string;
  testId: string;
  options: CheckOption[];
  /** what the field reads with nothing ticked, and the noun for three or more (page 29 ruling 3) */
  all: string;
  many: string;
}

/** The kept filters in order of use (owner 13 Dec 2026): kind, reason and coding come before the narrower ones. */
function useFilterSpecs(filters: EventFilterState): { primary: FilterSpec[]; secondary: FilterSpec[] } {
  const env = useEventHubEnv();
  const assets = useAssetOptions(filters.unitIds);
  const reasons = [...env.reasonCodes]
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((code) => ({ value: code.id, label: codeNameLabel(code), level: Math.max(0, code.level - 1) }));
  return {
    primary: [
      { field: 'physicalTypes', label: 'Kind', testId: 'filter-physical-types', options: optionsOf(PHYSICAL_TYPES, PHYSICAL_TYPE_LABELS), all: 'All kinds', many: 'kinds' },
      { field: 'reasonIds', label: 'Reason', testId: 'filter-reasons', options: reasons, all: 'All reasons', many: 'reasons' },
      { field: 'codingStates', label: 'Coding', testId: 'filter-coding-states', options: optionsOf(CODING_STATES, CODING_STATE_LABELS), all: 'All coding states', many: 'coding states' },
    ],
    secondary: [
      { field: 'scheduleClasses', label: 'Schedule', testId: 'filter-schedule-classes', options: optionsOf(SCHEDULE_CLASSES, SCHEDULE_CLASS_LABELS), all: 'All classes', many: 'classes' },
      { field: 'assetIds', label: 'Asset', testId: 'filter-assets', options: assets, all: 'All assets', many: 'assets' },
    ],
  };
}

function FilterSelect({ spec, filters, onChange }: { spec: FilterSpec } & EventFilterLineProps) {
  return (
    <MultiCheckSelect
      commitOnClose
      label={spec.label}
      allLabel={spec.all}
      manyLabel={(count) => `${count} ${spec.many}`}
      testId={spec.testId}
      options={spec.options}
      selected={filters[spec.field]}
      onChange={(next) => onChange({ ...filters, [spec.field]: next })}
    />
  );
}

/**
 * The list's filters after search and units (owner 13 Dec 2026: only the must-have ones, widths fit their words):
 * kind, reason, coding, ongoing / ended, schedule class and asset. AND between filters, OR within one; ticks are sent
 * when a list closes. Filters dropped from the row still read from a link's URL, and Reset filters clears them.
 */
export function EventFilterLine({ filters, onChange }: EventFilterLineProps) {
  const specs = useFilterSpecs(filters);
  const select = (spec: FilterSpec) => <FilterSelect key={spec.field} spec={spec} filters={filters} onChange={onChange} />;
  return (
    <>
      {specs.primary.map(select)}
      <OpenSelect value={filters.isOpen} onChange={(isOpen) => onChange({ ...filters, isOpen })} />
      {specs.secondary.map(select)}
    </>
  );
}
