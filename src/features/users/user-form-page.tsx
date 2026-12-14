import type { ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useUser } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { useAuth } from '@/contexts/AuthContext';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEditingToggle } from '@/features/master-data/plant-equipment/use-editing-toggle';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { returnTargetOf } from '@/features/ux-kit/page-layout/return-to';
import { FromPlantBadge } from './components/from-plant-badge';
import { useFromOtherPlant } from './components/use-from-other-plant';
import { UserAccountCard } from './components/user-account-card';
import { UserAccessSection } from './components/user-access-section';
import { UserPagesReached } from './components/user-pages-reached';
import { UserRecordActions } from './components/user-record-actions';
import { UserStatusBadge } from './components/user-status-badge';
import { EditUserForm } from './edit-user-form';
import { USER_MANAGEMENT_REFUSAL } from './model/user-help';
import { NewUserForm } from './new-user-form';

const EYEBROW = 'Administration';
const ENTRY = 'User management';

/** The list address the page returns to (`?back=` under `/users`), else `/users` (page 60 ruling 9). */
function useBack(): string {
  return returnTargetOf(useLocation().search, ['/users']) ?? '/users';
}

interface UserPageFrameProps {
  title: string;
  back: string;
  titleAside?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** A sub page of User management (owner 14 Dec 2026): "User management › <user>", the parent clickable; actions top right. */
function UserPageFrame({ title, back, titleAside, actions, children }: UserPageFrameProps) {
  return (
    <Page width="wide">
      <PageHeader parent={{ to: back, label: ENTRY }} title={title} titleAside={titleAside} actions={actions} />
      {children}
    </Page>
  );
}

/** `/users/new` and `/users/:userId`: the new-user step form, or a user's page (account, plant access, pages reached). */
export function UserFormPage() {
  const { canAdministerTenant } = useCapabilities();
  const { userId } = useParams();
  const back = useBack();
  return (
    <PageGate title={userId ? 'User' : 'New user'} allowed={canAdministerTenant} deniedText={USER_MANAGEMENT_REFUSAL} eyebrow={EYEBROW}>
      {userId ? (
        <UserRecord id={userId} back={back} />
      ) : (
        <UserPageFrame title="New user" back={back}>
          <NewUserForm back={back} />
        </UserPageFrame>
      )}
    </PageGate>
  );
}

function UserRecord({ id, back }: { id: string; back: string }) {
  const user = useUser(id);
  if (!user.data) {
    return (
      <UserPageFrame title="User" back={back}>
        <DataState state={dataStateOf(user)} error={user.error} onRetry={() => void user.refetch()} />
      </UserPageFrame>
    );
  }
  return <UserDetail user={user.data} back={back} />;
}

/** The status and, for a user from elsewhere, the home plant, as badges on the title's line. */
function UserBadges({ user }: { user: UserView }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <UserStatusBadge isActive={user.isActive} />
      <FromPlantBadge user={user} />
    </span>
  );
}

/**
 * `/users/:userId` (owner 14 Dec 2026): "User management › <name>" with the status badges, Deactivate / Delete (grey)
 * and Edit (primary) top right; the Account facts, the Plant access grants and the Pages reached as cards. Edit turns
 * the page into the Account → Roles → Review step form.
 */
function UserDetail({ user, back }: { user: UserView; back: string }) {
  const { session } = useAuth();
  const fromOtherPlant = useFromOtherPlant(user);
  const { editing, start, stop } = useEditingToggle(user.id);
  const actions = (
    <UserRecordActions user={user} isSelf={session?.user.id === user.id} fromOtherPlant={fromOtherPlant} back={back} editing={editing} onEdit={start} />
  );
  return (
    <UserPageFrame title={user.name} back={back} titleAside={<UserBadges user={user} />} actions={actions}>
      {editing ? (
        <EditUserForm key={user.id} user={user} onDone={stop} />
      ) : (
        <>
          <UserAccountCard user={user} />
          <UserAccessSection userId={user.id} userName={user.name} canWrite={user.accessManageable} />
          <UserPagesReached user={user} />
        </>
      )}
    </UserPageFrame>
  );
}
