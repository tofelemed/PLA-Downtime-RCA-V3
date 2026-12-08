import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { useKnowledgeBandOptions, type BandChoices } from '../hooks/use-knowledge-band-options';
import { useKnowledgeExport } from '../hooks/use-knowledge-export';
import { bandSummary, PUBLISHED_CHOICES, PUBLISHED_LABELS, withUnit, type KnowledgeFilterState, type PublishedChoice } from '../model/knowledge-filters';
import { KnowledgeExport, KnowledgeExportNote } from './knowledge-export';

export interface KnowledgeBandProps {
  value: KnowledgeFilterState;
  /** an updater of the latest filters, so a change made before the last one shows keeps it (filter race) */
  onChange: (next: FilterUpdate<KnowledgeFilterState>) => void;
}

interface ChoiceSelectProps {
  id: string;
  label: string;
  value: string;
  choices: BandChoices;
  onChange: (value: string) => void;
  /** a fixed width that holds the longest option, so the closed field keeps one line (page 24 ruling 6) */
  widthClass: string;
}

function ChoiceSelect({ id, label, value, choices, onChange, widthClass }: ChoiceSelectProps) {
  return <BandSelect id={id} label={label} value={value} options={choices.values} labelOf={choices.labelOf} onChange={onChange} widthClass={widthClass} />;
}

/** Line 2: Reason code and State, each at the width of its longest option. */
function SecondLine({ value, onChange, reasons }: KnowledgeBandProps & { reasons: BandChoices }) {
  return (
    <>
      <ChoiceSelect id="knowledge-reason" label="Reason code" value={value.reasonCodeId} choices={reasons} onChange={(reasonCodeId) => onChange((current) => ({ ...current, reasonCodeId }))} widthClass="sm:w-64" />
      <BandSelect<PublishedChoice>
        id="knowledge-published"
        label="State"
        value={value.published}
        options={PUBLISHED_CHOICES}
        labelOf={(choice) => PUBLISHED_LABELS[choice]}
        onChange={(published) => onChange((current) => ({ ...current, published }))}
        widthClass="sm:w-60"
      />
    </>
  );
}

/**
 * The knowledge base band (page 24 rulings 3–6): line 1 the search (it leads: finding a lesson by its words is the
 * page's main tool), Unit and Asset, with Export CSV at the far end; line 2 Reason code and State. No visible labels:
 * the options name the fields. Below 640 px one button reads the scope and opens every control and the export in a
 * sheet. Every filter is applied by the server; the URL keeps them.
 */
export function KnowledgeBand({ value, onChange }: KnowledgeBandProps) {
  const options = useKnowledgeBandOptions(value.unitId);
  const exporter = useKnowledgeExport(value);
  const summary = bandSummary(value, options.names);
  return (
    <PageBand
      label="Knowledge base filters"
      testId="knowledge-filters"
      summary={summary}
      end={<KnowledgeExport exporter={exporter} />}
      second={{ label: 'Filters', summary, content: <SecondLine value={value} onChange={onChange} reasons={options.reasons} />, note: <KnowledgeExportNote exporter={exporter} /> }}
    >
      <DebouncedSearchInput
        className="max-w-none sm:w-72 [&_input]:h-9"
        label="Search knowledge entries"
        placeholder="Search title, root cause or problem"
        value={value.text}
        onChange={(text) => onChange((current) => ({ ...current, text }))}
      />
      <ChoiceSelect id="knowledge-unit" label="Unit" value={value.unitId} choices={options.units} onChange={(unitId) => onChange((current) => withUnit(current, unitId, options.assetUnitOf))} widthClass="sm:w-48" />
      <ChoiceSelect id="knowledge-asset" label="Asset" value={value.assetId} choices={options.assets} onChange={(assetId) => onChange((current) => ({ ...current, assetId }))} widthClass="sm:w-56" />
    </PageBand>
  );
}
