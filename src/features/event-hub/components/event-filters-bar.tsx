import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { EVENT_TYPE_LABELS, SEVERITY_LABELS } from '@/features/ux-kit/labels/event-hub-labels';
import {
  CODING_STATE_LABELS,
  EVENT_RCA_STATE_LABELS,
  labelOf,
  PHYSICAL_STATE_LABELS,
  PHYSICAL_TYPE_LABELS,
  SCHEDULE_CLASS_LABELS,
  SOURCE_KIND_LABELS,
} from '@/features/ux-kit/labels';
import {
  CODING_STATES,
  EVENT_TYPES,
  PHYSICAL_STATES,
  PHYSICAL_TYPES,
  RCA_STATES,
  SCHEDULE_CLASSES,
  SEVERITIES,
  SOURCE_KINDS,
  toCodeFilters,
  VERIFICATION_STATES,
  type ArrayFilter,
  type EventFilterState,
} from '../model/event-filters';
import { useDeclaredScope } from '../hooks/use-declared-scope';
import { useAssetOptions } from '../hooks/use-asset-options';
import { useEventHubEnv } from '../use-event-hub-env';
import { MultiCheckSelect, type CheckOption } from './multi-check-select';
import { FilterFlagToggle } from './filter-flag-toggle';
import { MinDurationSelect } from './min-duration-select';
import { OpenSelect } from './open-select';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface EventFilterLineProps {
  filters: EventFilterState;
  onChange: (next: EventFilterState) => void;
  onReset: () => void;
}

const optionsOf = (values: readonly string[], labels: Readonly<Record<string, string>>): CheckOption[] =>
  values.map((value) => ({ value, label: labelOf(labels, value) }));

const SECONDARY: readonly ArrayFilter[] = ['eventTypes', 'scheduleClasses', 'assetIds', 'codingStates', 'verificationStates', 'rcaStates', 'sourceKinds', 'severities'];

/** E-7: supervisor verification of the coding (SME D13). */
const VERIFICATION_LABELS: Readonly<Record<(typeof VERIFICATION_STATES)[number], string>> = { verified: 'Verified', not_verified: 'Not verified' };

interface FilterSpec {
  field: ArrayFilter;
  /** the accessible name ("Kind: All kinds") */
  label: string;
  testId: string;
  options: CheckOption[];
  /** what the field reads with nothing ticked, and the noun for three or more (page 29 ruling 3) */
  all: string;
  many: string;
  widthClass?: string;
}

/** The More filters, each named by its options ("All event families"); the State shows its default "Ongoing, Ended". */
function secondarySpecs(assets: CheckOption[]): FilterSpec[] {
  return [
    { field: 'eventTypes', label: 'Event family', testId: 'filter-event-types', options: optionsOf(EVENT_TYPES, EVENT_TYPE_LABELS), all: 'All event families', many: 'event families' },
    { field: 'scheduleClasses', label: 'Schedule', testId: 'filter-schedule-classes', options: optionsOf(SCHEDULE_CLASSES, SCHEDULE_CLASS_LABELS), all: 'All classes', many: 'classes' },
    { field: 'assetIds', label: 'Asset', testId: 'filter-assets', options: assets, all: 'All assets', many: 'assets' },
    { field: 'codingStates', label: 'Coding', testId: 'filter-coding-states', options: optionsOf(CODING_STATES, CODING_STATE_LABELS), all: 'All coding states', many: 'coding states' },
    { field: 'verificationStates', label: 'Verification', testId: 'filter-verification', options: optionsOf(VERIFICATION_STATES, VERIFICATION_LABELS), all: 'Verified or not', many: 'verification states' },
    { field: 'rcaStates', label: 'Investigation', testId: 'filter-rca-states', options: optionsOf(RCA_STATES, EVENT_RCA_STATE_LABELS), all: 'All investigation states', many: 'investigation states' },
    { field: 'physicalStates', label: 'State', testId: 'filter-physical-states', options: optionsOf(PHYSICAL_STATES, PHYSICAL_STATE_LABELS), all: 'All states', many: 'states' },
    { field: 'sourceKinds', label: 'Origin', testId: 'filter-source-kinds', options: optionsOf(SOURCE_KINDS, SOURCE_KIND_LABELS), all: 'All origins', many: 'origins' },
    { field: 'severities', label: 'Severity', testId: 'filter-severities', options: optionsOf(SEVERITIES, SEVERITY_LABELS), all: 'All severities', many: 'severities' },
  ];
}

function useFilterLine(filters: EventFilterState) {
  const env = useEventHubEnv();
  const assets = useAssetOptions(filters.unitIds);
  const declared = useDeclaredScope(filters.unitIds);
  const flags = [filters.possibleDuplicate, filters.possibleRepeat, filters.minDurationSeconds !== null].filter(Boolean).length;
  const moreActive = SECONDARY.filter((field) => filters[field].length > 0).length + flags;
  const reasonOptions = [...env.reasonCodes]
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((code) => ({ value: code.id, label: codeNameLabel(code), level: Math.max(0, code.level - 1) }));
  const kinds: FilterSpec = { field: 'physicalTypes', label: 'Kind', testId: 'filter-physical-types', options: optionsOf(PHYSICAL_TYPES, PHYSICAL_TYPE_LABELS), all: 'All kinds', many: 'kinds', widthClass: 'w-40' };
  const reasons: FilterSpec = { field: 'reasonIds', label: 'Reason', testId: 'filter-reasons', options: reasonOptions, all: 'All reasons', many: 'reasons', widthClass: 'w-48' };
  return { declared, moreActive, primary: [kinds, reasons], secondary: secondarySpecs(assets) };
}

type SetFilter = <K extends keyof EventFilterState>(key: K, value: EventFilterState[K]) => void;

/**
 * Page 29 ruling 3: the band's second line ("Filters") — kind, reason, ongoing / ended, search, More filters, To code and
 * Reset filters, unlabelled and named by their options at fixed widths; "More filters" opens its row as the band's next
 * line (event family, schedule class, asset, coding / verification (E-7) / investigation / physical state, origin,
 * severity, minimum duration (E-1), possible duplicate (DT-04) and repeat stops). AND between filters, OR within one;
 * ticks are sent when a list closes.
 */
export function EventFilterLine({ filters, onChange, onReset }: EventFilterLineProps) {
  const line = useFilterLine(filters);
  const [showMore, setShowMore] = useState(line.moreActive > 0);
  const set: SetFilter = (key, value) => onChange({ ...filters, [key]: value });
  const select = (spec: FilterSpec) => <FilterSelect key={spec.field} spec={spec} filters={filters} set={set} />;
  return (
    <>
      {line.primary.map(select)}
      <OpenSelect value={filters.isOpen} onChange={(value) => set('isOpen', value)} />
      <DebouncedSearchInput label="Search description or source id" placeholder="Search events" value={filters.q} onChange={(q) => set('q', q)} className="w-56 [&_input]:h-9" />
      <Button variant="outline" size="sm" aria-expanded={showMore} onClick={() => setShowMore((open) => !open)} data-testid="more-filters">
        More filters{line.moreActive > 0 ? ` (${line.moreActive})` : ''}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onChange(toCodeFilters(filters, line.declared))}
        data-testid="filter-to-code"
        title={line.declared ? 'Production loss days in this window that still need a reason' : 'Stops in this window that still need a reason'}
      >
        To code
      </Button>
      <Button variant="ghost" size="sm" onClick={onReset}>
        Reset filters
      </Button>
      {showMore && (
        <div className="flex basis-full flex-wrap items-center gap-3" data-testid="more-filter-row">
          {line.secondary.map(select)}
          <MoreFilterExtras filters={filters} set={set} />
        </div>
      )}
    </>
  );
}

function FilterSelect({ spec, filters, set }: { spec: FilterSpec; filters: EventFilterState; set: SetFilter }) {
  return (
    <MultiCheckSelect
      commitOnClose
      label={spec.label}
      allLabel={spec.all}
      manyLabel={(count) => `${count} ${spec.many}`}
      widthClass={spec.widthClass}
      testId={spec.testId}
      options={spec.options}
      selected={filters[spec.field]}
      onChange={(next) => set(spec.field, next)}
    />
  );
}

/** The More filters' minimum duration and the two switches, unchanged. */
function MoreFilterExtras({ filters, set }: { filters: EventFilterState; set: SetFilter }) {
  return (
    <>
      <MinDurationSelect value={filters.minDurationSeconds} onChange={(value) => set('minDurationSeconds', value)} />
      <FilterFlagToggle
        id="filter-possible-duplicates"
        label="Possible duplicate stops only"
        title="Stops that overlap another stop of the same asset (or of the unit when neither has an asset)"
        checked={filters.possibleDuplicate}
        onChange={(value) => set('possibleDuplicate', value)}
      />
      <FilterFlagToggle
        id="filter-possible-repeats"
        label="Possible repeat stops only"
        title="Stops that began within 2 minutes after a stop of the same asset and reason ended (one incident?)"
        checked={filters.possibleRepeat}
        onChange={(value) => set('possibleRepeat', value)}
      />
    </>
  );
}
