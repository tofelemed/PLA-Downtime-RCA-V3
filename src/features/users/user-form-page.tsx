import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useCreateUser, useUpdateUser, useUser } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { returnTargetOf } from '@/features/ux-kit/page-layout/return-to';
import { StatusIcon } from '@/lib/icons';
import { UserAccessSection } from './components/user-access-section';
import { useGrantFailureToast } from './components/use-grant-failure-toast';
import { UserBand } from './components/user-band';
import { UserDetailsForm } from './components/user-details-form';
import { UserLifecycleActions } from './components/user-lifecycle-actions';
import { UserPagesReached } from './components/user-pages-reached';
import { useFromOtherPlant } from './components/use-from-other-plant';
import { detailsHelp, newUserHelp, statusHelp, USER_MANAGEMENT_REFUSAL } from './model/user-help';
import { grantPlantRoles } from './model/grant-plant-roles';
import { EMPTY_USER_FORM, formOf, toCreateInput, toUpdateInput, type UserFormValues } from './model/user-form';

const EYEBROW = 'Administration';

/** The list address the page returns to (`?back=` under `/users`), else `/users` (page 60 ruling 9). */
function useBack() {
  const target = returnTargetOf(useLocation().search, ['/users']);
  return { back: target ?? '/users', hasBack: target !== null };
}

/** `/users/new` and `/users/:userId`: a user's details, access, pages reached and status (was the "Edit User" dialog). */
export function UserFormPage() {
  const { canAdministerTenant } = useCapabilities();
  const { userId } = useParams();
  return (
    <PageGate title={userId ? 'User' : 'Add user'} allowed={canAdministerTenant} deniedText={USER_MANAGEMENT_REFUSAL} eyebrow={EYEBROW}>
      {userId ? <EditUser id={userId} /> : <NewUser />}
    </PageGate>
  );
}

function NewUser() {
  const navigate = useNavigate();
  const { back } = useBack();
  const create = useCreateUser();
  const feedback = useCommandFeedback();
  const { isSuperAdmin, roles } = useCapabilities();
  const choosePlant = isSuperAdmin || roles.includes('OrgAdmin');
  const reportGrantFailures = useGrantFailureToast();
  const submit = async (values: UserFormValues) => {
    const user = await feedback(() => create.submit(toCreateInput(values)), 'User created');
    const failures = await grantPlantRoles({ userId: user.id, roles: values.plantRoles, tenantId: values.tenantId });
    reportGrantFailures(failures);
    navigate(`/users/${user.id}`, { replace: true });
  };
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title="Add user" breadcrumbs={false} />
      <Section framed title="Details" help={newUserHelp()}>
        <UserDetailsForm mode="create" initial={EMPTY_USER_FORM} choosePlant={choosePlant} submitLabel="Create user" onSubmit={submit} onCancel={() => navigate(back)} />
      </Section>
    </Page>
  );
}

function EditUser({ id }: { id: string }) {
  const user = useUser(id);
  const state = dataStateOf(user);
  if (!user.data) {
    return (
      <Page>
        <PageHeader eyebrow={EYEBROW} title="User" breadcrumbs={false} />
        <DataState state={state} error={user.error} onRetry={() => void user.refetch()} />
      </Page>
    );
  }
  return <UserDetail user={user.data} />;
}

/** Why the profile is read-only: the user's home plant is another plant, or rank and reach. */
function ReadOnlyNote({ user, fromOtherPlant }: { user: UserView; fromOtherPlant: boolean }) {
  if (user.manageable) return null;
  const text = fromOtherPlant
    ? `Home plant: ${user.tenantName ?? 'another plant'}. You manage this user's access in this plant; their profile, sign-in type and status are changed in their home plant.`
    : 'You can see this user but not change it: it has your rank or a higher one, or it belongs elsewhere.';
  return (
    <Alert>
      <StatusIcon.info aria-hidden="true" className="h-4 w-4" />
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}

function UserDetail({ user }: { user: UserView }) {
  const navigate = useNavigate();
  const { back, hasBack } = useBack();
  const { session } = useAuth();
  const update = useUpdateUser();
  const feedback = useCommandFeedback();
  const fromOtherPlant = useFromOtherPlant(user);
  const submit = async (values: UserFormValues) => {
    const body = toUpdateInput(values, user);
    if (Object.keys(body).length === 0) return navigate(back);
    await feedback(() => update.submit({ id: user.id, body }), 'User updated');
  };
  const subject = { name: user.name, homePlant: user.tenantName ?? 'the home plant' };
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={user.name} breadcrumbs={false} />
      <UserBand user={user} back={back} hasBack={hasBack} />
      <ReadOnlyNote user={user} fromOtherPlant={fromOtherPlant} />
      <Section framed title="Details" help={detailsHelp(user.name)}>
        <UserDetailsForm key={user.updatedAt} mode="edit" initial={formOf(user)} choosePlant={false} readOnly={!user.manageable} submitLabel="Save changes" onSubmit={submit} onCancel={() => navigate(back)} subject={subject} />
      </Section>
      <UserAccessSection userId={user.id} userName={user.name} canWrite={user.accessManageable} />
      <UserPagesReached user={user} />
      {user.manageable && (
        <Section framed title="Status" help={statusHelp(user.name)}>
          <UserLifecycleActions user={user} isSelf={session?.user.id === user.id} back={back} />
        </Section>
      )}
    </Page>
  );
}
