import { DICTIONARY_KIND_LABELS, type DictionaryKind } from '@/api/v2/types/failure-dictionary';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { DictionaryFilterState } from './use-dictionary-filters';

const KINDS: readonly (DictionaryKind | '')[] = ['', ...(Object.keys(DICTIONARY_KIND_LABELS) as DictionaryKind[])];
const kindLabel = (kind: DictionaryKind | '') => (kind ? DICTIONARY_KIND_LABELS[kind] : 'All lists');
const classLabel = (code: string) => code || 'Every class';

export interface DictionaryBandProps {
  state: DictionaryFilterState;
  /** equipment class codes in force */
  classes: readonly string[];
}

/** "All lists · Every class", plus the search text when set (page 50 ruling 6). */
function summaryOf({ q, kind, equipmentClass }: DictionaryFilterState['filters']): string {
  const parts = [kindLabel(kind), classLabel(equipmentClass)];
  if (q.trim()) parts.push(`“${q.trim()}”`);
  return parts.join(' · ');
}

/**
 * The dictionary band (page 50 ruling 6): the search, "All lists" and "Every class", unlabelled and named by their
 * options; every choice goes to the server query and the URL (`?q=&kind=&class=`). Below 640 px one summary button.
 */
export function DictionaryBand({ state, classes }: DictionaryBandProps) {
  const { filters } = state;
  return (
    <PageBand label="Failure dictionary" summary={summaryOf(filters)} testId="dictionary-filters">
      <DebouncedSearchInput className="max-w-none sm:w-72 [&_input]:h-9" label="Search code or name" value={filters.q} onChange={state.setQ} />
      <BandSelect<DictionaryKind | ''> id="dictionary-kind" label="List" value={filters.kind} options={KINDS} labelOf={kindLabel} onChange={state.setKind} widthClass="sm:w-48" />
      <BandSelect<string> id="dictionary-class" label="Equipment class" value={filters.equipmentClass} options={['', ...classes]} labelOf={classLabel} onChange={state.setEquipmentClass} widthClass="sm:w-44" />
    </PageBand>
  );
}
