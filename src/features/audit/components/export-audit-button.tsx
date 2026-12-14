import { useId, useState } from 'react';
import { fetchAuditCsv, type AuditFilters } from '@/api/v2/queries/administration-audit';
import { Button } from '@/features/ux-kit/controls/button';
import { useToast } from '@/hooks/use-toast';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { ActionIcon, StatusIcon } from '@/lib/icons';
import { auditExportFileName } from '../model/audit-filters';

function download(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export interface ExportAuditButtonProps {
  filters: AuditFilters;
  timezone: string;
  /** the request is not known yet (the period's actions load): disabled and busy */
  waiting?: boolean;
  /** why there is nothing to export, shown beside the disabled button (UI review 63.9) */
  reason?: string | null;
}

/**
 * Downloads the filtered entries as CSV, built by the server (newest first, at most 10 000 rows; the limits are in the
 * entry list's help). Small and grey at the end of the entry list's head, where the filters are decided (owner 14 Dec
 * 2026): disabled while the request is not known, and with its reason on hover when nothing can be exported.
 */
export function ExportAuditButton({ filters, timezone, waiting = false, reason = null }: ExportAuditButtonProps) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const reasonId = useId();
  const run = async () => {
    setBusy(true);
    try {
      download(await fetchAuditCsv(filters), auditExportFileName(filters, timezone));
    } catch (error) {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => void run()}
        disabled={busy || waiting || Boolean(reason)}
        aria-busy={busy || waiting || undefined}
        aria-describedby={reason ? reasonId : undefined}
      >
        {busy ? <StatusIcon.loading aria-hidden="true" className="animate-spin" /> : <ActionIcon.export aria-hidden="true" />}
        Export CSV
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </div>
  );
}
