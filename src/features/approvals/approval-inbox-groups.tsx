import type { ReactNode } from 'react';
import type { useApprovalInbox } from '@/api/v2/queries/approvals';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { DataTable, ListPager } from '@/features/ux-kit/data-table';
import { OwnEmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { Section } from '@/features/ux-kit/page-layout';
import { approvalColumns, type InboxFormat } from './approval-inbox-columns';
import { approvalTitleText } from './model/approval-titles';
import { byWorkflow, workflowGroupOf } from './model/by-workflow';

const TITLE = 'Records waiting for a decision';

type Inbox = ReturnType<typeof useApprovalInbox>;

interface CardProps {
  inbox: Inbox;
  format: InboxFormat;
  /** all workflows are listed: one heading row per workflow (a chosen workflow is named by the select already) */
  grouped: boolean;
  /** the empty result's words */
  empty: string;
  /** opens a record's approval page */
  onOpen: (item: ApprovalItem) => void;
}

/** Loading and error through the shared table states; the empty result without a table; else the table and the pager. */
function InboxBody({ inbox, format, grouped, empty, onOpen }: CardProps) {
  const { rows, status, pager } = inbox;
  const columns = approvalColumns(format, rows);
  if (status.isLoading || status.isError) {
    return <DataTable caption={TITLE} columns={columns} rows={[]} getRowKey={(item) => item.id} status={status} pager="none" density="compact" />;
  }
  if (rows.length === 0 && !pager.canPrevious) {
    return (
      <div className="py-8" data-testid="approval-empty" role="status">
        <OwnEmptyMessage text={empty} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <DataTable
        caption={TITLE}
        columns={columns}
        rows={grouped ? byWorkflow(rows) : rows}
        getRowKey={(item) => `${item.kind}:${item.id}`}
        groupOf={grouped ? workflowGroupOf : undefined}
        pager="none"
        density="compact"
        onRowClick={onOpen}
        rowLabel={(item) => `Open the approval ${approvalTitleText(item.title, format.titleDates, item.kind)}`}
      />
      <ListPager pager={pager} label="To approve pages" />
    </div>
  );
}

/**
 * The one inbox card: titled for screen readers only (the tab names it), no help, its filter left-aligned above the list
 * (owner 13 Dec 2026: My work's tabs sit top right of the page), the pager inside.
 */
export function ApprovalInboxCard({ filter, ...props }: CardProps & { filter?: ReactNode }) {
  return (
    <Section framed titleHidden title={TITLE} attributes={{ 'data-testid': 'approval-groups' }}>
      {filter && <div className="mb-3 flex items-center">{filter}</div>}
      <InboxBody {...props} />
    </Section>
  );
}
