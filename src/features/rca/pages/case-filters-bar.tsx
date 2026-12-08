import type { RcaCauseView } from '@/features/master-data/api/master-data-types';
import { RCA_CAUSES } from '@/features/master-data/api/record-resource';
import { useRecordDetail } from '@/features/master-data/api/use-record-queries';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import type { CaseListFilters } from '../model/case-filters';
import {
  CASE_DUE_VALUES,
  CASE_OPEN_VALUES,
  CASE_PRIORITY_VALUES,
  CASE_STATUS_VALUES,
  caseDueWord,
  caseFilterSummary,
  caseOpenWord,
  casePriorityWord,
  caseStatusWord,
  causeSummaryText,
} from '../model/list-band-summary';
import { CauseCodeFilterChip } from './cause-code-filter-chip';
import { ListBandEnd } from './list-band-end';

interface CaseFiltersBarProps {
  value: CaseListFilters;
  /** an updater of the latest filters, so a change made before the last one shows keeps it (filter race) */
  onChange: (next: FilterUpdate<CaseListFilters>) => void;
}

/** Line 2: Status · Priority · Target date · Open or closed, named by their options at fixed widths, then the cause chip. */
function LineTwo({ value, onChange }: CaseFiltersBarProps) {
  const set = (patch: Partial<CaseListFilters>) => onChange((current) => ({ ...current, ...patch }));
  return (
    <div className="contents" data-testid="case-filters">
      <BandSelect id="case-status" label="Status" value={value.status} options={CASE_STATUS_VALUES} labelOf={caseStatusWord} onChange={(status) => set({ status })} widthClass="sm:w-44" />
      <BandSelect id="case-priority" label="Priority" value={value.priority} options={CASE_PRIORITY_VALUES} labelOf={casePriorityWord} onChange={(priority) => set({ priority })} widthClass="sm:w-44" />
      <BandSelect id="case-due" label="Target date" value={value.due} options={CASE_DUE_VALUES} labelOf={caseDueWord} onChange={(due) => set({ due })} widthClass="sm:w-44" />
      <BandSelect id="case-open" label="Open or closed" value={value.open} options={CASE_OPEN_VALUES} labelOf={caseOpenWord} onChange={(open) => set({ open })} widthClass="sm:w-44" />
      {value.causeCodeId && <CauseCodeFilterChip causeCodeId={value.causeCodeId} onRemove={() => set({ causeCodeId: undefined })} />}
    </div>
  );
}

/** The cause filter's words for the phone summary (the same query as the chip, so one request). */
function useCauseText(causeCodeId: string | undefined): string | undefined {
  const cause = useRecordDetail<RcaCauseView>(RCA_CAUSES, causeCodeId ?? null);
  return causeCodeId ? causeSummaryText(cause.data, cause.isError) : undefined;
}

/**
 * The Investigations band (page 18 ruling 3): line 1 the debounced title search with "New investigation" at its far end,
 * line 2 the four filters; below 640 px line 1 stays and line 2 folds into one "Filters" button. The server filters.
 */
export function CaseFiltersBar({ value, onChange }: CaseFiltersBarProps) {
  const causeText = useCauseText(value.causeCodeId);
  return (
    <PageBand
      label="Investigation filters"
      end={<ListBandEnd />}
      second={{ label: 'Filters', summary: caseFilterSummary(value, causeText), content: <LineTwo value={value} onChange={onChange} /> }}
    >
      <DebouncedSearchInput label="Search investigation titles" placeholder="Search titles" value={value.q} onChange={(q) => onChange((current) => ({ ...current, q }))} className="sm:w-72" />
    </PageBand>
  );
}
