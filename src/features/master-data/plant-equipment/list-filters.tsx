import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { MASTER_DATA_SORT_LABELS, RECORD_STATUS_FILTER_LABELS } from '@/features/ux-kit/labels';
import type { MasterDataSort, RecordStatusFilter } from '../api/master-data-types';
import { UnitScopeField } from '../components/unit-scope-field';
import type { ListFilters } from '../hooks/use-list-filters';

const STATUSES = Object.keys(RECORD_STATUS_FILTER_LABELS) as RecordStatusFilter[];
/** A select as wide as its chosen option, not its longest one ("Active", not "Active and retired"; owner 14 Dec 2026). */
const FIT_CHOSEN = '[field-sizing:content]';

export interface ListFilterFieldsProps {
  /** accessible name of the group, e.g. "Units filters" */
  label: string;
  filters: ListFilters;
  onChange: (patch: Partial<ListFilters>) => void;
  /** accessible name and placeholder of the search box, e.g. "Search units" */
  searchLabel: string;
  /** opt-in: the list's own status words (the units list: "Active units") */
  statusLabels?: Readonly<Record<RecordStatusFilter, string>>;
  /** opt-in: the unit scope, after the search (the assets list; `?unitId=`) */
  unit?: { unitId: string; onChange: (unitId: string) => void };
  /** opt-in: the list's own sort choices in order (the RCA templates: Name · Newest first); default all three */
  sortLabels?: Partial<Record<MasterDataSort, string>>;
  testId?: string;
}

/**
 * The filters of a Plant & equipment list (owner 14 Dec 2026): the search first, then the unit, the status and the sort;
 * no visible labels (the options name the fields), each as wide as its content (a select as wide as its chosen option).
 * Every choice lives in the URL (`useListFilters`); the server filters. They sit on the left of the list's card head.
 */
export function ListFilterFields({ label, filters, onChange, searchLabel, statusLabels = RECORD_STATUS_FILTER_LABELS, unit, sortLabels = MASTER_DATA_SORT_LABELS, testId }: ListFilterFieldsProps) {
  const sorts = Object.keys(sortLabels) as MasterDataSort[];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2" data-testid={testId}>
      <DebouncedSearchInput className="w-52 max-w-full" label={searchLabel} value={filters.q} onChange={(q) => onChange({ q })} />
      {unit && <UnitScopeField unitId={unit.unitId} onChange={unit.onChange} />}
      <BandSelect<RecordStatusFilter> id="md-status" label="Status" value={filters.status} options={STATUSES} labelOf={(value) => statusLabels[value]} onChange={(status) => onChange({ status })} widthClass={FIT_CHOSEN} />
      <BandSelect<MasterDataSort> id="md-sort" label="Sort" value={filters.sort} options={sorts} labelOf={(sort) => sortLabels[sort] ?? sort} onChange={(sort) => onChange({ sort })} widthClass={FIT_CHOSEN} />
    </div>
  );
}
