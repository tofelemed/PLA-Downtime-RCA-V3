import { useRetireStandby, useStandbyEquipmentPage } from '@/api/v2/queries/reliability-standby';
import type { StandbyEquipmentView } from '@/api/v2/types/reliability';
import { useState } from 'react';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataTable } from '@/features/ux-kit/data-table';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useAssetLookup } from '../shared/use-asset-lookup';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { useOperationTimes } from '../work-orders/work-order-times';
import { registrationColumns } from './standby-columns';
import { standbyEmptyText } from './standby-empty-text';

interface RetireDialogProps {
  row: StandbyEquipmentView | null;
  assetLabel: (id: string) => string;
  onClose: () => void;
}

/** "End standby duty?": the registration ends now; its demand and failure log is kept. */
function RetireStandbyDialog({ row, assetLabel, onClose }: RetireDialogProps) {
  const retire = useRetireStandby();
  const feedback = useSaveFeedback();
  // success → toast; a refusal → red alert inside the dialog, which stays open for a retry
  const run = (target: StandbyEquipmentView) => feedback.run(() => retire.submit(target.id), `${assetLabel(target.assetId)}: standby duty ended`);
  const close = () => {
    feedback.clearFailure();
    onClose();
  };
  return (
    <ConfirmDialog
      open={row !== null}
      onOpenChange={(open) => !open && close()}
      title={row ? `Retire standby duty of ${assetLabel(row.assetId)}?` : 'Retire standby duty?'}
      description="The duty ends now. Its demands and failures stay in the log and in the standby metrics."
      confirmLabel="Retire standby"
      destructive
      onConfirm={() => (row ? run(row) : undefined)}
    >
      {feedback.alert}
    </ConfirmDialog>
  );
}

/**
 * Standby registrations of the caller's scope, dates in the short plant form (page 47 ruling 20); retiring (after
 * confirmation) ends the duty now and keeps its log. Below 640 px each registration stacks.
 */
export function StandbyRegistrationsTable({ format, canWrite }: { format: ReliabilityFormat; canWrite: boolean }) {
  const page = useStandbyEquipmentPage();
  const { labelOf } = useAssetLookup();
  const times = useOperationTimes(format.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [retiring, setRetiring] = useState<StandbyEquipmentView | null>(null);
  return (
    <>
      <DataTable
        caption="Standby registrations"
        columns={registrationColumns({ times, assetLabel: labelOf, onRetire: canWrite ? setRetiring : null }, wide)}
        rows={page.rows}
        pager={page.pager}
        getRowKey={(r) => r.id}
        status={page.status}
        empty={{ title: 'No standby equipment', text: standbyEmptyText(canWrite) }}
      />
      <RetireStandbyDialog row={retiring} assetLabel={labelOf} onClose={() => setRetiring(null)} />
    </>
  );
}
