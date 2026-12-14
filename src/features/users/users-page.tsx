import { Link, useNavigate } from 'react-router-dom';
import { useUsersPage } from '@/api/v2/queries/administration-users';
import { Button } from '@/features/ux-kit/controls/button';
import { ALL } from '@/features/admin/shared/filter-select';
import { PageGate } from '@/features/admin/shared/page-gate';
import { SectionPage } from '@/features/admin/shared/section-page';
import { useUrlFilters } from '@/features/admin/shared/use-url-filters';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { GrantByEmailDialog } from './components/grant-by-email-dialog';
import { userColumns } from './components/user-columns';
import { UsersFilters } from './components/users-filters';
import { USER_MANAGEMENT_REFUSAL } from './model/user-help';
import { toFilters, USERS_DEFAULTS } from './model/users-list-filters';

/** Users of the selected plant (owner requirement "v2 only": replaces the v1 User Management page). */
export function UsersPage({ embedded = false }: { embedded?: boolean }) {
  const { canAdministerTenant } = useCapabilities();
  return (
    <PageGate title="Users" allowed={canAdministerTenant} deniedText={USER_MANAGEMENT_REFUSAL} eyebrow="Administration">
      <UsersScreen embedded={embedded} />
    </PageGate>
  );
}

/** The card's own actions at the right end of its head: Grant access… (grey), then New user (primary). */
function ListActions() {
  return (
    <>
      <GrantByEmailDialog />
      <Button asChild size="sm">
        <Link to="/users/new">
          <ActionIcon.add aria-hidden="true" />
          New user
        </Link>
      </Button>
    </>
  );
}

/**
 * The users card (owner 14 Dec 2026): the search, plant role and status in its head after the title, Grant access… and
 * New user at its right end; the shared table, the whole row opening the user with the list address kept as `back`.
 */
function UsersScreen({ embedded }: { embedded: boolean }) {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(USERS_DEFAULTS);
  const users = useUsersPage(toFilters(values));
  return (
    <SectionPage embedded={embedded} title="Users">
      <Section
        framed
        title="Users"
        filters={<UsersFilters values={values} onChange={setValues} />}
        actions={<ListActions />}
        attributes={{ 'data-testid': 'users-card' }}
      >
        <DataTable
          caption="Users"
          columns={userColumns({ wide, showStatus: values.status === ALL })}
          rows={users.rows}
          getRowKey={(user) => user.id}
          pager={users.pager}
          status={users.status}
          density="compact"
          empty={{ title: 'No users', text: 'No user matches the filters.' }}
          onRowClick={(user) => navigate(withReturnTo(`/users/${user.id}`, here))}
          rowLabel={(user) => `Open ${user.name}`}
        />
      </Section>
    </SectionPage>
  );
}
