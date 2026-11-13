import { useState } from 'react';
import { downloadText } from '@/features/rca/model/case-export';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { fetchKnowledgeForExport, knowledgeCsv } from '../model/knowledge-export';
import { toKnowledgeQuery, type KnowledgeFilterState } from '../model/knowledge-filters';

export interface KnowledgeExportState {
  run: () => void;
  busy: boolean;
  /** after a cut export: how many entries it wrote; after an empty one: why no file was written (UI review 24.1) */
  note: string | null;
  error: unknown;
}

/** Export CSV of every entry the filters match, up to the export limit (page 24 ruling 5; logic as before). */
export function useKnowledgeExport(filters: KnowledgeFilterState): KnowledgeExportState {
  const { number } = useNumberFormat();
  const [state, setState] = useState<{ busy: boolean; error: unknown; note: string | null }>({ busy: false, error: null, note: null });
  const run = async () => {
    setState({ busy: true, error: null, note: null });
    try {
      const { entries, truncated } = await fetchKnowledgeForExport(toKnowledgeQuery(filters, filters.text));
      if (entries.length === 0) {
        setState({ busy: false, error: null, note: 'No entry matches these filters, so there is nothing to export.' });
        return;
      }
      downloadText(knowledgeCsv(entries), 'rca-knowledge-base.csv', 'text/csv');
      setState({ busy: false, error: null, note: truncated ? `Exported the first ${number(entries.length)} entries; narrow the filters for the rest.` : null });
    } catch (error) {
      setState({ busy: false, error, note: null });
    }
  };
  return { ...state, run: () => void run() };
}
