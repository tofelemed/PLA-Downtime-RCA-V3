import { MASTER_DATA_SORT_LABELS, RECORD_STATUS_FILTER_LABELS } from '@/features/ux-kit/labels';
import type { MasterDataSort, RecordStatusFilter } from '../api/master-data-types';
import type { ListFilters } from '../hooks/use-list-filters';

/**
 * What a master-data list band is set to, in its controls' own words, for the folded band on a phone: the page's scope
 * words first, the search in quotes, the status and the sort ("All units · “pump” · Active · Code (A–Z)"). Opt-in
 * `statusLabels`: the list's own status words (page 45: "Active units"); default the shared ones.
 */
export function listBandSummary(
  filters: ListFilters,
  sortLabels: Partial<Record<MasterDataSort, string>> = MASTER_DATA_SORT_LABELS,
  scope?: string,
  statusLabels: Readonly<Record<RecordStatusFilter, string>> = RECORD_STATUS_FILTER_LABELS,
): string {
  const search = filters.q.trim();
  return [scope, search ? `“${search}”` : undefined, statusLabels[filters.status], sortLabels[filters.sort]]
    .filter((part): part is string => Boolean(part))
    .join(' · ');
}
