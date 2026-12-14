import { DICTIONARY_KIND_LABELS, type DictionaryKind } from '@/api/v2/types/failure-dictionary';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { DictionaryFilterState } from './use-dictionary-filters';

const KINDS: readonly (DictionaryKind | '')[] = ['', ...(Object.keys(DICTIONARY_KIND_LABELS) as DictionaryKind[])];
const kindLabel = (kind: DictionaryKind | '') => (kind ? DICTIONARY_KIND_LABELS[kind] : 'All lists');
const classLabel = (code: string) => code || 'Every class';

export interface DictionaryFiltersProps {
  state: DictionaryFilterState;
  /** equipment class codes in force */
  classes: readonly string[];
}

/**
 * The dictionary card's head (owner 14 Dec 2026): the search, "All lists" and "Every class", named by their options,
 * 32 px and sized to their content; every choice goes to the server query and the URL (`?q=&kind=&class=`).
 */
export function DictionaryFilters({ state, classes }: DictionaryFiltersProps) {
  const { filters } = state;
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="dictionary-filters">
      <DebouncedSearchInput className="w-56 max-w-none" label="Search code or name" value={filters.q} onChange={state.setQ} />
      <BandSelect<DictionaryKind | ''> id="dictionary-kind" label="List" value={filters.kind} options={KINDS} labelOf={kindLabel} onChange={state.setKind} widthClass="w-auto" />
      <BandSelect<string> id="dictionary-class" label="Equipment class" value={filters.equipmentClass} options={['', ...classes]} labelOf={classLabel} onChange={state.setEquipmentClass} widthClass="w-auto" />
    </div>
  );
}
