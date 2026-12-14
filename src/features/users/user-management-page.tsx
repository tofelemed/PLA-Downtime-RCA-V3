import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { AreaTabs, Page, PageHeader, type AreaTab } from '@/features/ux-kit/page-layout';
import { USER_MANAGEMENT_REFUSAL } from './model/user-help';
import { UsersPage } from './users-page';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const Delegations = lazy(() => import('@/features/delegations/delegations-page').then((m) => ({ default: m.DelegationsPage })));

type UsersTab = 'users' | 'delegations';
const TABS: readonly AreaTab[] = [
  { key: 'users', label: 'Users', to: '/users' },
  { key: 'delegations', label: 'Delegations', to: '/users?tab=delegations' },
];

/** Ask 60.1: the Permissions tab is gone; an old link opens the user it named, or the list without one. */
function permissionsRedirect(params: URLSearchParams): string {
  const user = params.get('user');
  return user ? `/users/${encodeURIComponent(user)}` : '/users';
}

/**
 * Administration › User management (owner 14 Dec 2026): the eyebrow and the title, the tabs Users · Delegations top
 * right in the header; each tab is one card whose filters and actions sit in its head.
 */
export function UserManagementPage() {
  const { canUseUserManagement, canDelegateApprovals } = useCapabilities();
  const [params] = useLatestSearchParams();
  // QA re-test 2026-10-19: an approval-role holder who is not an administrator has only their delegations
  if (!canUseUserManagement && canDelegateApprovals) return <Navigate replace to="/delegations" />;
  if (canUseUserManagement && params.get('tab') === 'permissions') return <Navigate replace to={permissionsRedirect(params)} />;
  const current: UsersTab = params.get('tab') === 'delegations' ? 'delegations' : 'users';
  return (
    <PageGate title="User management" allowed={canUseUserManagement} deniedText={USER_MANAGEMENT_REFUSAL} eyebrow="Administration">
      <Page width="wide">
        <PageHeader eyebrow="Administration" title="User management" breadcrumbs={false} actions={<AreaTabs tabs={TABS} current={current} inHeader label="User management" />} />
        <Suspense fallback={<DataState state="loading" />}>{current === 'users' ? <UsersPage embedded /> : <Delegations embedded />}</Suspense>
      </Page>
    </PageGate>
  );
}
