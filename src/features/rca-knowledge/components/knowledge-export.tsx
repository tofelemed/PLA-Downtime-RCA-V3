import { Button } from '@/features/ux-kit/controls/button';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import type { KnowledgeExportState } from '../hooks/use-knowledge-export';

/** The card's own button at the head's right end: "Export CSV" (grey secondary), "Exporting…" while it runs. */
export function KnowledgeExport({ exporter }: { exporter: KnowledgeExportState }) {
  return (
    <Button variant="secondary" disabled={exporter.busy} onClick={exporter.run} data-testid="knowledge-export">
      {exporter.busy ? 'Exporting…' : 'Export CSV'}
    </Button>
  );
}

/** The card's one "!" after an export that was cut or wrote nothing (ruling 5, UI review 24.1); nothing otherwise. */
export function KnowledgeExportNotice({ exporter }: { exporter: KnowledgeExportState }) {
  if (!exporter.note) return null;
  return <WarnGlyph text={exporter.note} testId="knowledge-export-note" />;
}
