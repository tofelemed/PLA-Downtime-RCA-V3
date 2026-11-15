import type { ReactNode } from 'react';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { MASTER_DATA_SORT_LABELS, RECORD_STATUS_FILTER_LABELS } from '@/features/ux-kit/labels';
import { cn } from '@/lib/utils';
import type { MasterDataSort, RecordStatusFilter } from '../api/master-data-types';
import type { ListFilters } from '../hooks/use-list-filters';
import { listBandSummary } from './list-band-summary';

export interface ListBandProps {
  /** accessible name of the band, e.g. "Assets scope" */
  label: string;
  filters: ListFilters;
  onChange: (patch: Partial<ListFilters>) => void;
  /** accessible name and placeholder of the search box, e.g. "Search assets" */
  searchLabel: string;
  /** the sort choices in order; default Code (A–Z) · Name (A–Z) · Newest first */
  sortLabels?: Partial<Record<MasterDataSort, string>>;
  /** opt-in: the page's own scope field placed first (e.g. the unit), with its words for the folded band ("All units") */
  leading?: { content: ReactNode; summary: string };
  /** opt-in: the band's far end, the page's exits and actions */
  end?: ReactNode;
  /**
   * opt-in: the list's own status words and the Status field's width (page 45: "Active units", `sm:w-56`); default the
   * shared words ("Active", "Retired", "Active and retired") at `sm:w-48`
   */
  status?: ListBandStatus;
  /** opt-in: the search box's width from 640 px, default `sm:w-72` (the asset band's `sm:w-60`, UI review 47.4) */
  searchWidthClass?: string;
  testId?: string;
}

export interface ListBandStatus {
  labels: Readonly<Record<RecordStatusFilter, string>>;
  widthClass?: string;
}

const STATUSES = Object.keys(RECORD_STATUS_FILTER_LABELS) as RecordStatusFilter[];
const SHARED_STATUS: ListBandStatus = { labels: RECORD_STATUS_FILTER_LABELS, widthClass: 'sm:w-48' };

/**
 * The filter band of a master-data list (pages 43–63 C-2), on the `PageBand` rules: the search, Status and Sort with no
 * visible labels (the options name the fields; screen readers get the names), at fixed widths, after any scope field
 * of the page. Below 640 px it folds into one button reading what it is set to. Every choice lives in the URL
 * (`useListFilters`); the server filters.
 */
export function ListBand({ label, filters, onChange, searchLabel, sortLabels = MASTER_DATA_SORT_LABELS, leading, end, testId, status = SHARED_STATUS, searchWidthClass = 'sm:w-72' }: ListBandProps) {
  const sorts = Object.keys(sortLabels) as MasterDataSort[];
  return (
    <PageBand label={label} summary={listBandSummary(filters, sortLabels, leading?.summary, status.labels)} end={end} testId={testId}>
      {leading?.content}
      <DebouncedSearchInput className={cn('max-w-none [&_input]:h-9', searchWidthClass)} label={searchLabel} value={filters.q} onChange={(q) => onChange({ q })} />
      <BandSelect<RecordStatusFilter>
        id="md-status"
        label="Status"
        value={filters.status}
        options={STATUSES}
        labelOf={(value) => status.labels[value]}
        onChange={(value) => onChange({ status: value })}
        widthClass={status.widthClass ?? SHARED_STATUS.widthClass}
      />
      <BandSelect<MasterDataSort> id="md-sort" label="Sort" value={filters.sort} options={sorts} labelOf={(sort) => sortLabels[sort] ?? sort} onChange={(sort) => onChange({ sort })} widthClass="sm:w-44" />
    </PageBand>
  );
}
