import { useState, type ReactNode } from 'react';
import { useUpdateRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import type { ActionStatus } from '../model/action-queue-filters';
import { CancelActionDialog } from './cancel-action-dialog';

export interface ActionStatusChange {
  /** sets the status; "cancelled" first asks for the reason */
  change: (action: RcaActionView, status: ActionStatus) => void;
  /** the cancel dialog, rendered once by the caller outside any table row (a portal's clicks bubble to the row) */
  dialog: ReactNode;
  error: unknown;
  pending: boolean;
}

/** One status PATCH for a list or a page of actions (same body as before: `{ status }`, or with `cancelReason`). */
export function useActionStatusChange(): ActionStatusChange {
  const update = useUpdateRcaAction();
  const [cancelling, setCancelling] = useState<RcaActionView | null>(null);
  const change = (action: RcaActionView, status: ActionStatus) => {
    if (status === 'cancelled') {
      setCancelling(action);
      return;
    }
    void update.submit({ action, body: { status } }).catch(() => null);
  };
  const dialog = cancelling ? (
    <CancelActionDialog
      action={cancelling}
      open
      onOpenChange={(open) => (open ? undefined : setCancelling(null))}
      onConfirm={(cancelReason) => update.submit({ action: cancelling, body: { status: 'cancelled', cancelReason } })}
      error={update.error}
    />
  ) : null;
  return { change, dialog, error: cancelling ? null : update.error, pending: update.isPending };
}
