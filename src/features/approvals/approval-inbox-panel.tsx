import { useNavigate } from 'react-router-dom';
import { useApprovalInbox } from '@/api/v2/queries/approvals';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { DataState } from '@/features/ux-kit/data-state';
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

function ApprovalInboxList() {
  const params = useInboxParams();
  const unitId = usePlantSelection().selection?.unit?.id;
  const inbox = useApprovalInbox(params.kind || undefined, DECIDABLE, unitId);
  const { titleDates, shortDateTime } = useApprovalDates();
  const format: InboxFormat = { wide: useMediaQuery('(min-width: 640px)', true), titleDates, shortDateTime };
  const navigate = useNavigate();
  const returnTo = useCurrentAddress();
  const open = (item: ApprovalItem) => navigate(withReturnTo(approvalHref(item), returnTo));
  const filter = <ApprovalWorkflowSelect value={params.kind} onChange={params.setKind} />;
  return (
    <div data-testid="approval-inbox">
      <ApprovalInboxCard inbox={inbox} format={format} grouped={!params.kind} empty={emptyReason(params.kind)} onOpen={open} filter={filter} />
    </div>
  );
}

/**
 * My work › To approve (owner 13 Dec 2026, was the Pending approvals page): the plant's pending records the reader may
 * decide, grouped by workflow, each opening its approval page; the workflow filter (`?kind=`) at the right of the card's
 * head. A header unit narrows it to that unit's records and the plant-wide ones, live on change.
 */
export function ApprovalInboxPanel() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see pending approvals." />;
  return <ApprovalInboxList key={tenantId} />;
}
