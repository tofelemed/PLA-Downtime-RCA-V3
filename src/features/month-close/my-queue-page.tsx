import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { MyPeriodsTab } from './my-periods-tab';
import { MyRcaActionsTab } from './my-rca-actions-tab';
import { MyTasksTab } from './my-tasks-tab';
import { MyWorkTabRow } from './my-work-tab-row';
import { defaultTabFor, myWorkHref, myWorkTabOf, myWorkTabsFor, nextTabOf } from './my-work-tabs';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** The reader's tabs in their first tab's order (Ask 1, 36.3), first tab, current tab (`?tab=` wins) and the tab after it. */
function useMyWorkTabs() {
  const capabilities = useCapabilities();
  const [params] = useLatestSearchParams();
  const reader = { canViewAnalysis: capabilities.canViewAnalysis, hasPeriodRole: capabilities.canWritePeriods || capabilities.canApproveRevisions };
  const tabs = myWorkTabsFor(reader);
  const first = defaultTabFor(reader);
  const tab = myWorkTabOf(params.get('tab'), tabs, first);
  return { tabs, first, tab, next: nextTabOf(tabs, tab) };
}

function MyWorkScreen() {
  const { tabs, first, tab, next } = useMyWorkTabs();
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="my-queue">
        <PageHeader eyebrow="Daily operations" title="My work" />
        <MyWorkTabRow tabs={tabs} current={tab} first={first} />
        {tab === 'periods' && <MyPeriodsTab />}
        {tab === 'rca-actions' && <MyRcaActionsTab first={first} />}
        {tab === 'tasks' && <MyTasksTab />}
        {next && <PageFootStrip next={{ to: myWorkHref(next.key, first), label: next.label }} />}
      </div>
    </Page>
  );
}

/**
 * "My work" (UX audit §5.7, page 36) at `/my-queue`: tabs Periods (the reconciliation queue, SME R3 / R6) · RCA actions
 * (the user's corrective actions) · Tasks (the user's open tasks) as links, chosen with `?tab=`; the reader's first tab
 * has a bare address. Each tab reads only its own list from the server. My work writes nothing.
 */
export function MyQueuePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see your work." />;
  return <MyWorkScreen />;
}
