import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ApprovalInboxPanel } from '@/features/approvals/approval-inbox-panel';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { MyPeriodsTab } from './my-periods-tab';
import { MyRcaActionsTab } from './my-rca-actions-tab';
import { MyTasksTab } from './my-tasks-tab';
import { MyWorkTabRow } from './my-work-tab-row';
import { defaultTabFor, myWorkTabOf, myWorkTabsFor } from './my-work-tabs';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** The reader's tabs (To approve first, then the first work tab: Ask 1, 36.3), first tab and current tab (`?tab=` wins). */
function useMyWorkTabs() {
  const capabilities = useCapabilities();
  const [params] = useLatestSearchParams();
  const reader = {
    canReachApprovals: capabilities.canReachApprovals,
    canViewAnalysis: capabilities.canViewAnalysis,
    hasPeriodRole: capabilities.canWritePeriods || capabilities.canApproveRevisions,
  };
  const tabs = myWorkTabsFor(reader);
  const first = defaultTabFor(reader);
  const tab = myWorkTabOf(params.get('tab'), tabs, first);
  return { tabs, first, tab };
}

function MyWorkScreen() {
  const { tabs, first, tab } = useMyWorkTabs();
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="my-queue">
        <PageHeader eyebrow="Daily operations" title="My work" actions={<MyWorkTabRow tabs={tabs} current={tab} first={first} />} />
        {tab === 'approve' && <ApprovalInboxPanel />}
        {tab === 'periods' && <MyPeriodsTab />}
        {tab === 'rca-actions' && <MyRcaActionsTab first={first} />}
        {tab === 'tasks' && <MyTasksTab />}
      </div>
    </Page>
  );
}

/**
 * "My work" (UX audit §5.7, page 36) at `/my-queue`: tabs To approve (the approvals inbox, owner 13 Dec 2026) · Periods
 * (the reconciliation queue, SME R3 / R6) · RCA actions (the user's corrective actions) · Tasks (the user's open tasks)
 * as links, chosen with `?tab=`; each only for who can use it, the reader's first tab with a bare address. Each tab reads
 * only its own list from the server; the page itself writes nothing (decisions are To approve's own).
 */
export function MyQueuePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see your work." />;
  return <MyWorkScreen />;
}
