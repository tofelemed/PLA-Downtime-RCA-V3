import { useNavigate } from 'react-router-dom';
import { useDeleteUser } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { ActionIcon } from '@/lib/icons';
import { UserActivationButton } from './user-activation-button';

/**
 * Owner D24 (Ask 60.4, "Keep delete, warn"): Delete stays allowed; the request log keeps only the user's id, so the
 * confirmation says the user's audit entries then read "Unknown user".
 */
const DELETE_WARNING =
  'The user and its access grants are removed for good. Their entries in the audit log will then read “Unknown user”. Deactivate instead if the history should keep a name.';

export interface UserLifecycleActionsProps {
  user: UserView;
  isSelf: boolean;
  /** where the page goes after a delete: the list as it was left */
  back: string;
}

/**
 * Deactivate (confirmed) or activate a user at the start, Delete (confirmed, destructive) apart at the far end (page
 * 60 ruling 16); for users the caller may manage.
 */
export function UserLifecycleActions({ user, isSelf, back }: UserLifecycleActionsProps) {
  const navigate = useNavigate();
  const remove = useDeleteUser();
  const feedback = useCommandFeedback();
  if (isSelf) {
    return <p className="text-sm text-muted-foreground">You cannot deactivate or delete your own account.</p>;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <UserActivationButton user={user} />
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <ActionIcon.delete aria-hidden="true" />
            Delete user
          </Button>
        }
        title={`Delete ${user.name}?`}
        description={DELETE_WARNING}
        confirmLabel="Delete user"
        destructive
        onConfirm={async () => {
          await feedback(() => remove.submit(user.id), 'User deleted');
          navigate(back);
        }}
      />
    </div>
  );
}
