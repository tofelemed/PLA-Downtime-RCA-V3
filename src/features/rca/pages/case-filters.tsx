import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import type { CaseListFilters } from '../model/case-filters';
import {
  CASE_DUE_VALUES,
  CASE_OPEN_VALUES,
  CASE_PRIORITY_VALUES,
  CASE_STATUS_VALUES,
  caseDueWord,
  caseOpenWord,
  casePriorityWord,
  caseStatusWord,
} from '../model/list-band-summary';
import { CauseCodeFilterChip } from './cause-code-filter-chip';

export interface CaseFiltersProps {
  value: CaseListFilters;
  /** an updater of the latest filters, so a change made before the last one shows keeps it (filter race) */
  onChange: (next: FilterUpdate<CaseListFilters>) => void;
}

/**
 * The Investigations card's filters, in its head (owner P03 D1, 14 Dec card heads): the title search first, then Status,
 * Priority, Target date and Open or closed named by their options, widths fitting their content; the cause chip when the
 * list was opened from Recurring causes or Cause portfolio. The server filters.
 */
export function CaseFilters({ value, onChange }: CaseFiltersProps) {
  const set = (patch: Partial<CaseListFilters>) => onChange((current) => ({ ...current, ...patch }));
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Investigation filters" data-testid="case-filters">
      <DebouncedSearchInput label="Search investigation titles" placeholder="Search titles" value={value.q} onChange={(q) => set({ q })} className="w-56 max-w-none" />
      <BandSelect id="case-status" label="Status" value={value.status} options={CASE_STATUS_VALUES} labelOf={caseStatusWord} onChange={(status) => set({ status })} widthClass="w-auto" />
      <BandSelect id="case-priority" label="Priority" value={value.priority} options={CASE_PRIORITY_VALUES} labelOf={casePriorityWord} onChange={(priority) => set({ priority })} widthClass="w-auto" />
      <BandSelect id="case-due" label="Target date" value={value.due} options={CASE_DUE_VALUES} labelOf={caseDueWord} onChange={(due) => set({ due })} widthClass="w-auto" />
      <BandSelect id="case-open" label="Open or closed" value={value.open} options={CASE_OPEN_VALUES} labelOf={caseOpenWord} onChange={(open) => set({ open })} widthClass="w-auto" />
      {value.causeCodeId && <CauseCodeFilterChip causeCodeId={value.causeCodeId} onRemove={() => set({ causeCodeId: undefined })} />}
    </div>
  );
}
