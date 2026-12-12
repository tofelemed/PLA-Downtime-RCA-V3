import { useNavigate } from 'react-router-dom';
import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useDeleteRcaCase } from '@/api/v2/queries/rca-commands';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { ActionIcon } from '@/lib/icons';
import { useCaseWorkspace } from './case-context';

/**
 * Delete the investigation (page 19 ruling 12: on the Definition card, no longer in the header), hidden when the server
 * would refuse it for reasons on screen: a closed case or one with links (the case view carries no link count, so the
 * links list is read). Other refusals (actions, a case opened from a recommendation) show the server's reason in the
 * dialog. Writers only: the caller renders it where the case is editable.
 */
export function DeleteCase() {
  const { rca } = useCaseWorkspace();
  const navigate = useNavigate();
  const remove = useDeleteRcaCase();
  const links = useRcaLinks(rca.id);
  if (rca.status === 'Closed' || (links.data?.length ?? 0) > 0) return null;
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          <ActionIcon.delete aria-hidden="true" className="mr-1 h-4 w-4" />
          Delete
        </Button>
      }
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
