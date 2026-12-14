import { useNavigate } from 'react-router-dom';
import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useDeleteRcaCase } from '@/api/v2/queries/rca-commands';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { useCaseWorkspace } from './case-context';

/**
 * Whether "Delete…" is offered (P03 D6 More menu): writers on an open investigation without links. The server would refuse
 * a closed case or one with links for reasons on screen (the case view carries no link count, so the links list is read).
 */
export function useCanDeleteCase(): boolean {
  const { rca, readOnly } = useCaseWorkspace();
  const links = useRcaLinks(rca.id);
  return !readOnly && rca.status !== 'Closed' && links.data !== undefined && links.data.length === 0;
}

/**
 * Delete the investigation, opened from the header's More menu. Other refusals (actions, a case opened from a
 * recommendation) show the server's reason in the dialog.
 */
export function DeleteCaseDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { rca } = useCaseWorkspace();
  const navigate = useNavigate();
  const remove = useDeleteRcaCase();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Delete this investigation?"
      description="Its analysis records are deleted with it. Investigations with actions or trigger recommendations cannot be deleted."
      confirmLabel="Delete investigation"
      destructive
      onConfirm={async () => {
        await remove.submit(rca);
        navigate('/rca', { replace: true });
      }}
    >
      {remove.error ? <FriendlyErrorAlert error={remove.error} /> : null}
    </ConfirmDialog>
  );
}
