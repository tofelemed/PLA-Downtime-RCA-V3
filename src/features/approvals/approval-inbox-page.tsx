import { useNavigate } from 'react-router-dom';
import { useApprovalInbox } from '@/api/v2/queries/approvals';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { pageNameOf } from '@/features/auth/navigation-items';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ApprovalInboxCard } from './approval-inbox-groups';
import type { InboxFormat } from './approval-inbox-columns';
import { approvalHref } from './approval-links';
import { ApprovalWorkflowSelect } from './approval-workflow-select';
import { emptyReason } from './model/inbox-words';
import { useApprovalDates } from './use-approval-dates';
import { useInboxParams } from './use-inbox-params';

/** Only what the reader may decide (the server leaves out their own requests; a SuperAdmin keeps them). */
const DECIDABLE = true;

function ApprovalInboxScreen() {
  const params = useInboxParams();
  const unitId = usePlantSelection().selection?.unit?.id;
  const inbox = useApprovalInbox(params.kind || undefined, DECIDABLE, unitId);
  const { titleDates, shortDateTime } = useApprovalDates();
  const format: InboxFormat = { wide: useMediaQuery('(min-width: 640px)', true), titleDates, shortDateTime };
  const navigate = useNavigate();
  const returnTo = useCurrentAddress();
  const open = (item: ApprovalItem) => navigate(withReturnTo(approvalHref(item), returnTo));
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="approval-inbox">
        <PageHeader title={pageNameOf('/approvals')} actions={<ApprovalWorkflowSelect value={params.kind} onChange={params.setKind} />} />
        <ApprovalInboxCard inbox={inbox} format={format} grouped={!params.kind} empty={emptyReason(params.kind)} onOpen={open} />
      </div>
    </Page>
  );
}

/**
 * `/approvals`: the plant's pending records the reader may decide, grouped by workflow, each opening its approval page.
 * A header unit narrows it to that unit's records and the plant-wide ones, live on change (owner 13 Dec 2026).
 */
export function ApprovalInboxPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see pending approvals." />;
  return <ApprovalInboxScreen key={tenantId} />;
}
