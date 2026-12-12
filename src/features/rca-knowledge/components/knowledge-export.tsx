import { Button } from '@/features/ux-kit/controls/button';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { ActionIcon } from '@/lib/icons';
import type { KnowledgeExportState } from '../hooks/use-knowledge-export';

/** The band's far end: "Export CSV" (outline, export glyph), "Exporting…" while it runs. */
export function KnowledgeExport({ exporter }: { exporter: KnowledgeExportState }) {
  return (
    <Button size="sm" variant="outline" disabled={exporter.busy} onClick={exporter.run}>
      <ActionIcon.export aria-hidden="true" className="mr-1 h-4 w-4" />
      {exporter.busy ? 'Exporting…' : 'Export CSV'}
    </Button>
  );
}

/** The cut note and the error, on the band's last line (ruling 5); nothing otherwise. */
export function KnowledgeExportNote({ exporter }: { exporter: KnowledgeExportState }) {
  if (!exporter.note && !exporter.error) return null;
  return (
    <div className="space-y-2">
      {exporter.note && (
        <p role="status" className="text-xs text-muted-foreground">
          {exporter.note}
        </p>
      )}
      {exporter.error ? <FriendlyErrorAlert error={exporter.error} /> : null}
    </div>
  );
}
