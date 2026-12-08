import { lazy, Suspense } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { USER_MANAGEMENT_REFUSAL } from './model/user-help';
import { UsersPage } from './users-page';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const Delegations = lazy(() => import('@/features/delegations/delegations-page').then((m) => ({ default: m.DelegationsPage })));

type UsersTab = 'users' | 'delegations';
const TABS: readonly { key: UsersTab; label: string; to: string }[] = [
  { key: 'users', label: 'Users', to: '/users' },
  { key: 'delegations', label: 'Delegations', to: '/users?tab=delegations' },
];

/** User management's tabs as links in the shared tab look (page 60 ruling 2): Users (no key), Delegations. */
function UsersTabRow({ current }: { current: UsersTab }) {
  const ref = useSelectedInView<HTMLElement>(current);
  return (
    <nav ref={ref} aria-label="User management" className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {TABS.map(({ key, label, to }) => (
          <li key={key} className={TAB_ROW_CLASSES.item}>
            <Link to={to} aria-current={key === current ? 'page' : undefined} className={tabLinkClass(key === current)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Ask 60.1: the Permissions tab is gone; an old link opens the user it named, or the list without one. */
function permissionsRedirect(params: URLSearchParams): string {
  const user = params.get('user');
  return user ? `/users/${encodeURIComponent(user)}` : '/users';
}

/** One workspace for membership and temporary approval-role access (page 60): Users · Delegations. */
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
        <PageHeader eyebrow="Administration" title="User management" />
        <UsersTabRow current={current} />
        <Suspense fallback={<DataState state="loading" />}>
          {current === 'users' ? (
            <>
              <UsersPage embedded />
              <PageFootStrip next={{ to: '/users?tab=delegations', label: 'Delegations' }} />
            </>
          ) : (
            <Delegations embedded />
          )}
        </Suspense>
      </Page>
    </PageGate>
  );
}
