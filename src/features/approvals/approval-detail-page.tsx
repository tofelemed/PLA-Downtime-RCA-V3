import { lazy, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { removeDecidedApproval } from '@/api/v2/queries/approval-inbox-cache';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { Skeleton } from '@/components/ui/skeleton';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { useReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useToast } from '@/hooks/use-toast';
import { ApprovalDecisionCard } from './approval-decision-card';
import { ApprovalHeaderFacts, ApprovalStateOrOutcome, ApprovalWorkspaceButton } from './approval-detail-header';
import { isApprovalKind } from './approval-kinds';
import { ApprovalNotice } from './approval-notice';
import { ApprovalOutcomeCard } from './approval-outcome-card';
import { ApprovalChangesCard } from './changes/approval-changes-panel';
import { EvidenceLayout } from './evidence/approval-evidence';
import { evidenceOf } from './evidence/evidence-registry';
import { PeriodReviewActions } from './inline/period-review-decision';
import { approvalTitleText } from './model/approval-titles';
import { useApprovalDates } from './use-approval-dates';
import { useApprovalItem } from './use-approval-item';
import { useWorkspaceLink } from './use-workspace-link';

const PeriodReviewBody = lazy(() => import('./evidence/period-review-evidence').then((m) => ({ default: m.PeriodReviewBody })));

const INBOX = '/my-queue?tab=approve';
const INBOX_NAME = 'My work';
const GONE = 'This record is not waiting for your approval any more: it was decided, withdrawn or is outside your approval roles.';
const NOT_FOUND = 'This address does not name an approval workflow. Open the record from the pending approvals list.';

/** The inbox as the reader left it (`?back=`, page 41 ruling 18), else the bare inbox. */
const useInboxAddress = () => useReturnTo(INBOX, ['/my-queue', '/approvals']);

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

/** A pending period review: the period page's Accounting composition, its decision in the header (owner P02). */
const isPeriodReview = (item: ApprovalItem) => item.kind === 'period-review' && !item.outcome;

/**
 * Under the header: a period revision (the period page's Accounting composition) or a month close step shows the figures it is decided on beside "Your decision"
 * (owner 13 Dec, decision 3); any other record shows what changes, then the decision or, once decided, its outcome.
 */
function ApprovalBody({ item, onDecided }: { item: ApprovalItem; onDecided: (label: string) => void }) {
  if (isPeriodReview(item)) {
    return (
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <PeriodReviewBody item={item} />
      </Suspense>
    );
  }
  const evidence = evidenceOf(item);
  if (evidence) return <EvidenceLayout item={item} evidence={evidence} decision={<ApprovalDecisionCard item={item} onDecided={onDecided} />} />;
  return (
    <>
      <ApprovalChangesCard item={item} />
      {item.outcome ? <ApprovalOutcomeCard item={item} outcome={item.outcome} /> : <ApprovalDecisionCard item={item} onDecided={onDecided} />}
    </>
  );
}

/**
 * One record: the parent link back to the inbox as it was left, the title with the state once beside it, workflow, unit
 * and number as short facts, and the record's own page as the header's action.
 */
function ApprovalDetail({ item }: { item: ApprovalItem }) {
  const backTo = useInboxAddress();
  const decided = useDecided(item, backTo);
  const workspace = useWorkspaceLink(item);
  const title = approvalTitleText(item.title, useApprovalDates().titleDates, item.kind);
  useDocumentTitle(`${title} · approval`);
  const review = isPeriodReview(item);
  const actions = (
    <>
      {workspace?.href && <ApprovalWorkspaceButton link={workspace} />}
      {review && <PeriodReviewActions item={item} onDecided={(label) => void decided(label)} />}
    </>
  );
  return (
    <Page width={review || evidenceOf(item) ? 'wide' : 'default'}>
      <div className="space-y-4" data-testid="approval-detail">
        <PageHeader parent={{ to: backTo, label: INBOX_NAME }} title={title} titleAside={<ApprovalStateOrOutcome item={item} />} meta={<ApprovalHeaderFacts item={item} />}
          actions={workspace?.href || review ? actions : undefined} documentTitle={false} />
        <ApprovalBody item={item} onDecided={(label) => void decided(label)} />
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
