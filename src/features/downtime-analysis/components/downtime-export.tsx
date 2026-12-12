import { useId } from 'react';
import { useCreateExport } from '@/api/v2/queries/exports';
import type { reportSnapshot } from '@/api/v2/queries/reports';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { useToast } from '@/hooks/use-toast';
import { ActionIcon } from '@/lib/icons';
import { hasPeriodSelection, type DowntimeFilters } from '../model/downtime-filters';

export type DowntimeSnapshot = ReturnType<typeof reportSnapshot> | null;

/** Why the period-summary export is not offered for these filters (page 13 ruling 7). */
function exportReason(filters: DowntimeFilters): string {
  return hasPeriodSelection(filters)
    ? 'This export supports units and dates. Clear product, shift and crew filters to export matching figures.'
    : 'Exports contain approved figures only: choose “Approved only” and wait for approved periods.';
}

/**
 * "Export period summary" at the band's far end on the snapshot pages (page 13 ruling 7): money roles only (the period
 * summary carries value columns; the server refuses others), the page snapshot's export request, disabled with its
 * reason on hover and focus while drafts are included or a product, shift or crew filter is set.
 */
export function DowntimeExport({ filters, snapshot }: { filters: DowntimeFilters; snapshot: DowntimeSnapshot }) {
  const { canViewMoney } = useCapabilities();
  const exportRequest = hasPeriodSelection(filters) ? null : snapshot?.exportRequest;
  const exporter = useCreateExport();
  const reasonId = useId();
  const { toast } = useToast();
  if (!canViewMoney) return null;
  const startExport = async () => {
    if (!exportRequest) return;
    try {
      await exporter.submit(exportRequest);
      toast({ title: 'Export started', description: 'The period summary is being prepared from the approved figures.' });
    } catch (error) {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
    }
  };
  const reason = exportRequest ? null : exportReason(filters);
  return (
    <span title={reason ?? undefined} data-testid="downtime-export-reason">
      <Button size="sm" variant="outline" disabled={!exportRequest || exporter.isPending} title={reason ?? undefined} aria-describedby={reason ? reasonId : undefined} onClick={startExport} data-testid="downtime-export">
        <ActionIcon.export aria-hidden className="mr-1 h-4 w-4" />
        Export period summary
      </Button>
      {reason && <span id={reasonId} className="sr-only">{reason}</span>}
    </span>
  );
}
