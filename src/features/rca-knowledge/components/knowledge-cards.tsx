import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { applyFilterUpdate, useLatestSearchParams, type FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { useKnowledgeBandOptions } from '../hooks/use-knowledge-band-options';
import { useKnowledgeExport } from '../hooks/use-knowledge-export';
import { filtersFromParams, paramsFromFilters, withHeaderUnit, type KnowledgeFilterState } from '../model/knowledge-filters';
import { entriesHelp, sharedHelp } from '../model/knowledge-help';
import { KnowledgeExport, KnowledgeExportNotice } from './knowledge-export';
import { KnowledgeFilters } from './knowledge-filters-bar';
import { KnowledgeTable } from './knowledge-table';
import { SharedLessons } from './shared-lessons';

/** The URL's filters with the header unit laid on (owner P03 D3), and the updater of the URL's own keys (filter race). */
function useEntryFilters() {
  const [params, setParams] = useLatestSearchParams();
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  const options = useKnowledgeBandOptions(unitId ?? 'all');
  const filters = withHeaderUnit(filtersFromParams(params), unitId, options.assetUnitOf);
  const setFilters = (next: FilterUpdate<KnowledgeFilterState>) =>
    setParams((latest) => applyFilterUpdate(latest, filtersFromParams, paramsFromFilters, next), { replace: true });
  return { filters, options, setFilters, clear: () => setParams({}, { replace: true }) };
}

/**
 * The Entries view (owner 14 Dec card heads): one "Knowledge entries" card — its filters in the head (search first),
 * the "?" (data basis, lesson status, record quality), the export's "!" and "Export CSV" at the right end — then the
 * table. A failed export shows its error above the table.
 */
export function EntriesCard() {
  const { filters, options, setFilters, clear } = useEntryFilters();
  const exporter = useKnowledgeExport(filters);
  return (
    <Section
      framed
      title="Knowledge entries"
      help={entriesHelp()}
      filters={<KnowledgeFilters value={filters} onChange={setFilters} assets={options.assets} reasons={options.reasons} />}
      notices={<KnowledgeExportNotice exporter={exporter} />}
      actions={<KnowledgeExport exporter={exporter} />}
    >
      {exporter.error ? <FriendlyErrorAlert error={exporter.error} /> : null}
      <KnowledgeTable filters={filters} onClear={clear} />
    </Section>
  );
}

/** The From other plants view's card: the shared lessons, read-only, with its "?" (data basis, lesson status). */
export function SharedCard() {
  return (
    <Section framed title="Lessons from other plants" help={sharedHelp()}>
      <SharedLessons />
    </Section>
  );
}
