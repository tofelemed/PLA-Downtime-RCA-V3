import { Link, useNavigate } from 'react-router-dom';
import { useUsersPage } from '@/api/v2/queries/administration-users';
import { Button } from '@/components/ui/button';
import { ALL, FilterSelect } from '@/features/admin/shared/filter-select';
import { PageGate } from '@/features/admin/shared/page-gate';
import { SectionPage } from '@/features/admin/shared/section-page';
import { useUrlFilters } from '@/features/admin/shared/use-url-filters';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable } from '@/features/ux-kit/data-table';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { Section } from '@/features/ux-kit/page-layout';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { GrantByEmailDialog } from './components/grant-by-email-dialog';
import { userColumns } from './components/user-columns';
import { USER_MANAGEMENT_REFUSAL, userListHelp } from './model/user-help';
import { bandSummary, ROLE_FILTER_OPTIONS, STATUS_OPTIONS, toFilters, USERS_DEFAULTS, type UserUrlFilters } from './model/users-list-filters';

/** Users of the selected plant (owner requirement "v2 only": replaces the v1 User Management page). */
export function UsersPage({ embedded = false }: { embedded?: boolean }) {
  const { canAdministerTenant } = useCapabilities();
  return (
    <PageGate title="Users" allowed={canAdministerTenant} deniedText={USER_MANAGEMENT_REFUSAL} eyebrow="Administration">
      <UsersScreen embedded={embedded} />
    </PageGate>
  );
}

interface UsersBandProps {
  values: UserUrlFilters;
  onChange: (patch: Partial<UserUrlFilters>) => void;
}

/** The band above the list (page 60 ruling 3): search, plant role and status, named by their options; one button on a phone. */
function UsersBand({ values, onChange }: UsersBandProps) {
  return (
    <PageBand label="Users scope" summary={bandSummary(values)} testId="users-band">
      <DebouncedSearchInput
        className="max-w-none sm:w-64 [&_input]:h-9"
        label="Search users by name or e-mail"
        placeholder="Search name or e-mail"
        value={values.q}
        onChange={(q) => onChange({ q })}
      />
      <FilterSelect label="Role" className="h-9" value={values.role} options={ROLE_FILTER_OPTIONS} onChange={(role) => onChange({ role })} />
      <FilterSelect label="Status" className="h-9" value={values.status} options={STATUS_OPTIONS} onChange={(status) => onChange({ status })} />
    </PageBand>
  );
}

function ListActions() {
  return (
    <>
      <GrantByEmailDialog />
      <Button asChild>
        <Link to="/users/new">
          <ActionIcon.add aria-hidden="true" />
          Add user
        </Link>
      </Button>
    </>
  );
}

function UsersScreen({ embedded }: { embedded: boolean }) {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(USERS_DEFAULTS);
  const users = useUsersPage(toFilters(values));
  return (
    <SectionPage embedded={embedded} title="Users">
      <UsersBand values={values} onChange={setValues} />
      <Section framed title="User list" actions={<ListActions />} help={userListHelp()} attributes={{ 'data-testid': 'users-card' }}>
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
