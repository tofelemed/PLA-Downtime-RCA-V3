import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { removeDecidedApproval } from '@/api/v2/queries/approval-inbox-cache';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { useReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useToast } from '@/hooks/use-toast';
import { ApprovalBand } from './approval-band';
import { ApprovalDecisionCard } from './approval-decision-card';
import { isApprovalKind } from './approval-kinds';
import { ApprovalNotice } from './approval-notice';
import { ApprovalOutcomeCard } from './approval-outcome-card';
import { ApprovalChangesCard } from './changes/approval-changes-panel';
import { approvalTitleText } from './model/approval-titles';
import { useApprovalDates } from './use-approval-dates';
import { useApprovalItem } from './use-approval-item';
import { useWorkspaceLink } from './use-workspace-link';

const INBOX = '/approvals';
const GONE = 'This record is not waiting for your approval any more: it was decided, withdrawn or is outside your approval roles.';
const NOT_FOUND = 'This address does not name an approval workflow. Open the record from the pending approvals list.';

/** The inbox as the reader left it (`?back=`, page 41 ruling 18), else the bare inbox. */
const useInboxAddress = () => useReturnTo(INBOX, [INBOX]);

/** After a server-confirmed decision: the row leaves every cached inbox page, a toast says what happened, the inbox as left. */
function useDecided(item: ApprovalItem, backTo: string) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const tenantId = useV2TenantId();
  const { toast } = useToast();
  return async (label: string) => {
    if (tenantId) await removeDecidedApproval(client, tenantId, item);
    toast({ title: label, description: `${item.kindLabel}: ${item.title}` });
    navigate(backTo);
  };
}

function ApprovalDetail({ item }: { item: ApprovalItem }) {
  const backTo = useInboxAddress();
  const decided = useDecided(item, backTo);
  const title = approvalTitleText(item.title, useApprovalDates().titleDates);
  useDocumentTitle(`${title} · approval`);
  return (
    <Page>
      <div className="space-y-4" data-testid="approval-detail">
        <PageHeader eyebrow="Overview" title={title} breadcrumbs={false} documentTitle={false} />
        <ApprovalBand item={item} backTo={backTo} />
        <ApprovalChangesCard item={item} />
        {item.outcome ? <ApprovalOutcomeCard item={item} outcome={item.outcome} /> : <ApprovalDecisionCard item={item} onDecided={(label) => void decided(label)} />}
      </div>
    </Page>
  );
}

function ApprovalDetailScreen({ kind, id }: { kind: string; id: string }) {
  const item = useApprovalItem(kind, id);
  const backTo = useInboxAddress();
  const workspace = useWorkspaceLink(item.data);
  if (item.isLoading) return <DataState state="loading" />;
  // a record read earlier in this session keeps its last answer in the cache: its own page stays one click away
  if (item.isGone) return <ApprovalNotice title="No longer pending" detail={GONE} backTo={backTo} workspace={workspace} />;
  if (item.isError || !item.data) return <DataState state="error" error={item.error} onRetry={() => void item.refetch()} />;
  return <ApprovalDetail item={item.data} />;
}

/** `/approvals/:kind/:id`: one record, what changes, and the decision — or, once decided, the decision as a record (page 42). */
export function ApprovalDetailPage() {
  const tenantId = useV2TenantId();
  const { kind = '', id = '' } = useParams();
  const backTo = useInboxAddress();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see pending approvals." />;
  if (!isApprovalKind(kind)) return <ApprovalNotice title="Approval not found" detail={NOT_FOUND} backTo={backTo} />;
  return <ApprovalDetailScreen key={`${tenantId}:${kind}:${id}`} kind={kind} id={id} />;
}
