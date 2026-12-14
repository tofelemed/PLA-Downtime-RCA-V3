import { useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeleteUser } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ActionIcon } from '@/lib/icons';
import { UserActivationButton } from './user-activation-button';

/**
 * Owner D24 (Ask 60.4, "Keep delete, warn"): Delete stays allowed; the request log keeps only the user's id, so the
 * confirmation says the user's audit entries then read "Unknown user".
 */
const DELETE_WARNING =
  'The user and its access grants are removed for good. Their entries in the audit log will then read “Unknown user”. Deactivate instead if the history should keep a name.';
const SELF_REASON = 'You cannot deactivate or delete your own account.';

/** Why the profile cannot be changed here: the user's home plant is another plant, or rank and reach. */
function readOnlyReason(user: UserView, fromOtherPlant: boolean): string {
  return fromOtherPlant
    ? `Home plant: ${user.tenantName ?? 'another plant'}. You manage this user's access in this plant; their profile, sign-in type and status are changed in their home plant.`
    : 'You can see this user but not change it: it has your rank or a higher one, or it belongs elsewhere.';
}

/** A grey button that cannot be used, its reason on hover and for screen readers. */
function BlockedButton({ label, reason, primary = false }: { label: string; reason: string; primary?: boolean }) {
  const id = useId();
  return (
    <>
      <DisabledReason id={id} reason={reason} />
      <Button variant={primary ? 'default' : 'secondary'} disabled aria-describedby={id}>
        {label}
      </Button>
    </>
  );
}

/** Delete (grey; the confirmation is destructive and warns about the audit log), then back to the list. */
function DeleteUserButton({ user, back }: { user: UserView; back: string }) {
  const navigate = useNavigate();
  const remove = useDeleteUser();
  const feedback = useCommandFeedback();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary">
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
  );
}

export interface UserRecordActionsProps {
  user: UserView;
  isSelf: boolean;
  fromOtherPlant: boolean;
  /** where the page goes after a delete: the list as it was left */
  back: string;
  editing: boolean;
  onEdit: () => void;
}

/**
 * The user page's actions top right (owner 14 Dec 2026): Deactivate / Activate and Delete (grey), then Edit (primary).
 * A user the caller may not change shows Edit closed with the reason on hover; nobody deactivates or deletes their own
 * account (closed, the reason on hover). Who may do what is unchanged (`manageable`).
 */
export function UserRecordActions({ user, isSelf, fromOtherPlant, back, editing, onEdit }: UserRecordActionsProps) {
  if (!user.manageable) return <BlockedButton label="Edit" reason={readOnlyReason(user, fromOtherPlant)} primary />;
  return (
    <>
      {isSelf ? (
        <BlockedButton label={user.isActive ? 'Deactivate user' : 'Activate user'} reason={SELF_REASON} />
      ) : (
        <>
          <UserActivationButton user={user} />
          <DeleteUserButton user={user} back={back} />
        </>
      )}
      {!editing && (
        <Button type="button" onClick={onEdit} data-testid="user-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}
