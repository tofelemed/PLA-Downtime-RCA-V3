import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import type { BandChoices } from '../hooks/use-knowledge-band-options';
import { PUBLISHED_CHOICES, PUBLISHED_LABELS, type KnowledgeFilterState, type PublishedChoice } from '../model/knowledge-filters';

export interface KnowledgeFiltersProps {
  value: KnowledgeFilterState;
  /** an updater of the latest filters, so a change made before the last one shows keeps it (filter race) */
  onChange: (next: FilterUpdate<KnowledgeFilterState>) => void;
  /** the header unit's assets (every asset without one) and the reason codes */
  assets: BandChoices;
  reasons: BandChoices;
}

/**
 * The Knowledge entries card's filters, in its head (owner 14 Dec card heads, as RCA analysis): the search first, then
 * Asset, Reason code and State, named by their options, widths fitting their content. The unit is the header's. The
 * server filters; the URL keeps them.
 */
export function KnowledgeFilters({ value, onChange, assets, reasons }: KnowledgeFiltersProps) {
  const set = (patch: Partial<KnowledgeFilterState>) => onChange((current) => ({ ...current, ...patch }));
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Knowledge base filters" data-testid="knowledge-filters">
      <DebouncedSearchInput className="w-56 max-w-none" label="Search knowledge entries" placeholder="Search title, root cause or problem" value={value.text} onChange={(text) => set({ text })} />
      <BandSelect id="knowledge-asset" label="Asset" value={value.assetId} options={assets.values} labelOf={assets.labelOf} onChange={(assetId) => set({ assetId })} widthClass="w-auto" />
      <BandSelect id="knowledge-reason" label="Reason code" value={value.reasonCodeId} options={reasons.values} labelOf={reasons.labelOf} onChange={(reasonCodeId) => set({ reasonCodeId })} widthClass="w-auto" />
      <BandSelect<PublishedChoice>
        id="knowledge-published"
        label="State"
        value={value.published}
        options={PUBLISHED_CHOICES}
        labelOf={(choice) => PUBLISHED_LABELS[choice]}
        onChange={(published) => set({ published })}
        widthClass="w-auto"
      />
    </div>
  );
}
