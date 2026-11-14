import { useNavigate } from 'react-router-dom';
import type { useApprovalInbox } from '@/api/v2/queries/approvals';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { DataTable, ListPager } from '@/features/ux-kit/data-table';
import { EmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { Section } from '@/features/ux-kit/page-layout';
import { withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { approvalColumns, type InboxFormat } from './approval-inbox-columns';
import { approvalHref } from './approval-links';
import { ApprovalStateBadge } from './approval-state-cell';
import { approvalTitleText } from './model/approval-titles';
import { inboxHelp } from './model/inbox-help';

const TITLE = 'Records waiting for a decision';
const EMPTY_TITLE = 'No pending approvals for your roles';

interface ApprovalGroup {
  kind: string;
  label: string;
  items: ApprovalItem[];
}

/** Rows of the page grouped by workflow, groups in the order their oldest record waits (the page is oldest first). */
function groupApprovals(rows: readonly ApprovalItem[]): ApprovalGroup[] {
  const groups = new Map<string, ApprovalGroup>();
  rows.forEach((item) => {
    const group = groups.get(item.kind) ?? { kind: item.kind, label: item.kindLabel, items: [] };
    group.items.push(item);
    groups.set(item.kind, group);
  });
  return [...groups.values()];
}

type Inbox = ReturnType<typeof useApprovalInbox>;

/** One workflow: its h3 (with the state once when every row shares it, ruling 6) and its table. */
function GroupBlock({ group, format }: { group: ApprovalGroup; format: InboxFormat }) {
  const navigate = useNavigate();
  const mixed = new Set(group.items.map((item) => item.state)).size > 1;
  const open = (item: ApprovalItem) => navigate(withReturnTo(approvalHref(item), format.returnTo));
  return (
    <div className="space-y-2" data-testid="approval-group" data-kind={group.kind}>
      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {group.label}
        {!mixed && <ApprovalStateBadge kind={group.kind} state={group.items[0].state} />}
      </h3>
      <DataTable caption={`Waiting for a decision: ${group.label}`} columns={approvalColumns({ format, mixed })} rows={group.items} getRowKey={(item) => `${item.kind}:${item.id}`}
        pager="none" onRowClick={open} rowsHaveLink rowLabel={(item) => `Open the approval ${approvalTitleText(item.title, format.titleDates)}`} />
    </div>
  );
}

/** Loading and error through the shared table states; the empty reason without a table; else the groups and the pager. */
function InboxBody({ inbox, format, empty }: { inbox: Inbox; format: InboxFormat; empty: string }) {
  const { rows, status, pager } = inbox;
  if (status.isLoading || status.isError) {
    return <DataTable caption={TITLE} columns={approvalColumns({ format, mixed: false })} rows={[]} getRowKey={(item) => item.id} status={status} pager="none" />;
  }
  if (rows.length === 0 && !pager.canPrevious) {
    return (
      <div className="rounded-md border px-4 py-10" data-testid="approval-empty" role="status">
        <EmptyMessage empty={{ title: EMPTY_TITLE, text: empty }} />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {groupApprovals(rows).map((group) => <GroupBlock key={group.kind} group={group} format={format} />)}
      <ListPager pager={pager} label="Pending approvals pages" />
    </div>
  );
}

interface CardProps {
  inbox: Inbox;
  format: InboxFormat;
  /** the empty reason for the band's settings */
  empty: string;
  /** the list's time in the short plant form, for the help's data basis */
  asOf: string | null;
}

/** The one inbox card (page 41 rulings 5, 19): titled for screen readers, one help, the groups as h3, the pager inside. */
export function ApprovalInboxCard({ inbox, format, empty, asOf }: CardProps) {
  return (
    <Section framed titleHidden title={TITLE} help={inboxHelp({ asOf })} attributes={{ 'data-testid': 'approval-groups' }}>
      <InboxBody inbox={inbox} format={format} empty={empty} />
    </Section>
  );
}
