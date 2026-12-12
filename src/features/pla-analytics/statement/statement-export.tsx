import { useId, useState } from 'react';
import { fetchAllStatementRows, type LossStatementQuery } from '@/api/v2/queries/loss-statement';
import { Button } from '@/features/ux-kit/controls/button';
import { withByteOrderMark } from '@/features/event-hub/model/csv-text';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { exportFileName, plantFileDay } from '@/features/ux-kit/format/export-file-name';
import { saveBlob } from '@/features/ux-kit/save-blob';
import { ActionIcon } from '@/lib/icons';
import { statementCsv } from '../model/statement-page';

export interface StatementExportProps {
  query: LossStatementQuery;
  /** why the export is not offered (not "Approved only", or provisional figures); null = offered */
  blockedReason: string | null;
  timezone: string;
}

/**
 * CSV of the window's statement rows, approved figures only like the other PLA exports: every page of the
 * server's rows, written as the server sent them (decimal strings). At the band's far end for every role (the CSV
 * has no money columns). While blocked the button stays focusable (`aria-disabled`) so keyboard and screen-reader
 * users reach its reason, which also shows on hover (owner D8 item 4, D11).
 */
export function StatementExport({ query, blockedReason, timezone }: StatementExportProps) {
  const reasonId = useId();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const blocked = blockedReason !== null;
  const run = async () => {
    if (blocked || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const rows = await fetchAllStatementRows(query);
      const blob = new Blob([withByteOrderMark(statementCsv(rows))], { type: 'text/csv;charset=utf-8' });
      saveBlob(blob, exportFileName(['loss-statement', plantFileDay(query.from, timezone, '')]));
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1" data-testid="statement-export">
      <Button
        size="sm"
        variant="outline"
        aria-disabled={blocked || busy || undefined}
        aria-describedby={blocked ? reasonId : undefined}
        title={blockedReason ?? undefined}
        className={blocked ? 'cursor-not-allowed opacity-50' : undefined}
        onClick={() => void run()}
        data-testid="statement-export-start"
      >
        <ActionIcon.export className="mr-1 h-4 w-4" aria-hidden="true" />
        Export statement (CSV)
      </Button>
      {blocked && (
        <span id={reasonId} className="sr-only">
          {blockedReason}
        </span>
      )}
      {failure ? <FriendlyErrorAlert error={failure} /> : null}
    </div>
  );
}
