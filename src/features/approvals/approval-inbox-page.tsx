import { useApprovalInbox } from '@/api/v2/queries/approvals';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { pageNameOf } from '@/features/auth/navigation-items';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useCurrentAddress } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ApprovalInboxBand } from './approval-inbox-band';
import { ApprovalInboxCard } from './approval-inbox-groups';
import type { InboxFormat } from './approval-inbox-columns';
import { emptyReason } from './model/inbox-words';
import { useApprovalDates } from './use-approval-dates';
import { useInboxParams } from './use-inbox-params';

function ApprovalInboxScreen() {
  const params = useInboxParams();
  const inbox = useApprovalInbox(params.kind || undefined, params.decidable);
  const { titleDates, shortDateTime } = useApprovalDates();
  const format: InboxFormat = { wide: useMediaQuery('(min-width: 640px)', true), titleDates, shortDateTime, returnTo: useCurrentAddress() };
  const asOf = inbox.query.data?.pages[inbox.pager.pageIndex]?.asOf;
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="approval-inbox">
        <PageHeader eyebrow="Overview" title={pageNameOf('/approvals')} />
        <ApprovalInboxBand params={params} refreshing={Boolean(inbox.status.isRefreshing)} onRefresh={() => void inbox.query.refetch()} />
        <ApprovalInboxCard inbox={inbox} format={format} empty={emptyReason(params.decidable, params.kind)} asOf={asOf ? shortDateTime(asOf) : null} />
      </div>
    </Page>
  );
}

/** `/approvals`: the plant's pending records for the reader's approval roles, grouped by workflow (page 41). */
export function ApprovalInboxPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see pending approvals." />;
  return <ApprovalInboxScreen key={tenantId} />;
}
