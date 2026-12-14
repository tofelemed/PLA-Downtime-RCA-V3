import { useId } from 'react';
import type { useVerifyRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import type { ActionStatusChange } from '../../actions/use-action-status-change';
import { useDoneBlockedReason, type CompletionFormState } from '../../actions/use-completion-form';
import { useCanWriteRca } from '../../actions/use-can-write-rca';
import type { ActionAccess } from '../../model/action-access';
import { ActionMoreMenu, statusMovesOf } from './action-more-menu';

export interface ActionHeaderActionsProps {
  action: RcaActionView;
  access: ActionAccess;
  completion: CompletionFormState;
  verify: ReturnType<typeof useVerifyRcaAction>;
  status: ActionStatusChange;
  onEdit: () => void;
}

/** "Mark done": sends the Completion card's fields with the status (same PATCH); disabled with the separation-of-duties reason on hover. */
function MarkDone({ action, completion }: Pick<ActionHeaderActionsProps, 'action' | 'completion'>) {
  const blocked = useDoneBlockedReason(action);
  const reasonId = useId();
  return (
    <>
      <DisabledReason id={reasonId} reason={blocked} />
      <Button disabled={Boolean(blocked) || completion.pending} aria-describedby={blocked ? reasonId : undefined} onClick={() => completion.save(true)} data-testid="mark-done">
        Mark done
      </Button>
    </>
  );
}

/**
 * The action page's header actions (P03 D9): More (status moves, Cancel action…), Edit (grey, RCA writers), Verify now
 * when the window has ended (writers), and Mark done (primary, writers, while unfinished). An owner who is not a writer
 * gets the status moves only; the server checks every move again.
 */
export function ActionHeaderActions({ action, access, completion, verify, status, onEdit }: ActionHeaderActionsProps) {
  const canWriteRca = useCanWriteRca();
  const markDone = canWriteRca && access.canWork && action.status !== 'done';
  const verifyNow = canWriteRca && action.verificationStatus === 'due';
  return (
    <>
      <ActionMoreMenu moves={statusMovesOf(action, access, canWriteRca)} onMove={(next) => status.change(action, next)} busy={status.pending} />
      {canWriteRca && (
        <Button variant="secondary" onClick={onEdit} data-testid="edit-action">
          Edit
        </Button>
      )}
      {verifyNow && (
        <Button variant={markDone ? 'secondary' : 'default'} disabled={verify.isPending} onClick={() => void verify.submit(action).catch(() => null)} data-testid="verify-action">
          Verify now
        </Button>
      )}
      {markDone && <MarkDone action={action} completion={completion} />}
    </>
  );
}
