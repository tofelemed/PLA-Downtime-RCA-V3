import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRcaActionPage, type RcaActionQueueFilters } from '@/api/v2/queries/rca-pickers';
import type { RcaActionListItemView } from '@/api/v2/types/rca-pickers';
import { DataTable, StackedCell, type DataTableColumn, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { actionHrefOf } from '../model/action-anchor';
import { useRcaFormat } from '../use-rca-format';
import { ActionOverdueBadge } from './action-meta';
import { ActionStatusBadge } from './action-status-badge';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

type Row = RcaActionListItemView;

interface ColumnContext {
  userName: (id: string | null) => string;
  shortDay: (value: string | null) => string;
  showOwner: boolean;
}

/** The action on its investigation's Recommendations & actions, where its row is a deep-link target (page 19 phase E). */
const actionsPath = (action: Row) => actionHrefOf(action.case.id, action.id);
const caseTitle = (action: Row) => action.case.title || 'Untitled investigation';

function DueCell({ action, shortDay }: { action: Row; shortDay: ColumnContext['shortDay'] }) {
  if (!action.dueDate) return <span className="text-muted-foreground">No due date</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {shortDay(action.dueDate)}
      <ActionOverdueBadge action={action} />
    </span>
  );
}

function CaseLink({ action }: { action: Row }) {
  return (
    <Link className={LINK_CLASS} to={actionsPath(action)} data-testid="action-case-link">
      {caseTitle(action)}
    </Link>
  );
}

const ownerOf = (action: Row, context: ColumnContext) => (action.ownerId ? context.userName(action.ownerId) : <span className="text-muted-foreground">No owner</span>);

function wideColumns(context: ColumnContext): DataTableColumn<Row>[] {
  return [
    { id: 'title', header: 'Action', cell: (action) => <span className="font-medium">{action.title}</span> },
    { id: 'case', header: 'Investigation', cell: (action) => <CaseLink action={action} /> },
    ...(context.showOwner ? [{ id: 'owner', header: 'Owner', cell: (action: Row) => ownerOf(action, context) }] : []),
    { id: 'due', header: 'Due', cell: (action) => <DueCell action={action} shortDay={context.shortDay} />, nowrap: true },
    { id: 'status', header: 'Status', cell: (action) => <ActionStatusBadge status={action.status} />, nowrap: true },
  ];
}

/** Below 640 px: the action, its status and due day, then the owner and the investigation (ruling 14, X16). */
function stackedColumns(context: ColumnContext): DataTableColumn<Row>[] {
  const due = (action: Row) => (action.dueDate ? <span className="inline-flex flex-wrap items-center gap-1">Due <DueCell action={action} shortDay={context.shortDay} /></span> : <DueCell action={action} shortDay={context.shortDay} />);
  const owner = (action: Row) => (action.ownerId ? `Owner ${context.userName(action.ownerId)}` : 'No owner');
  const cell = (action: Row) => (
    <StackedCell
      testId="action-stacked"
      lines={[
        { parts: [<span key="title">{action.title}</span>], tone: 'strong' },
        { parts: [<ActionStatusBadge key="status" status={action.status} />, <span key="due">{due(action)}</span>] },
        { parts: [...(context.showOwner ? [owner(action)] : []), <CaseLink key="case" action={action} />], tone: 'muted' },
      ]}
    />
  );
  return [{ id: 'title', header: 'Action', cell }];
}

export interface ActionQueueTableProps {
  filters: RcaActionQueueFilters;
  empty: DataTableEmpty;
  /** rows per page (default 20) */
  pageSize?: number;
  caption?: string;
  /** opt-in: false leaves the Owner column out where every row is the reader's own (page 18 ruling 21); default true */
  showOwner?: boolean;
}

/**
 * F-7: actions across the investigations of the scope (`GET /v2/rca-actions`), due date first, keyset pages. A row opens
 * the action on its investigation's actions, as its Investigation link does (page 18 ruling 16, its build-tasks item 2);
 * the rows stack below 640 px.
 */
export function ActionQueueTable({ filters, empty, pageSize, caption = 'Actions', showOwner = true }: ActionQueueTableProps) {
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { shortDay } = useRcaFormat();
  const paged = useRcaActionPage(filters, pageSize);
  const ownerIds = useMemo(() => paged.rows.map((row) => row.ownerId), [paged.rows]);
  const users = useUserNames(ownerIds);
  const columns = useMemo(() => {
    const context = { userName: users.nameOf, shortDay, showOwner };
    return wide ? wideColumns(context) : stackedColumns(context);
  }, [wide, users.nameOf, shortDay, showOwner]);
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={paged.rows}
      getRowKey={(row) => row.id}
      pager={paged.pager}
      status={paged.status}
      empty={empty}
      onRowClick={(row) => navigate(actionsPath(row))}
      rowsHaveLink
      rowLabel={(row) => `Open the actions of ${caseTitle(row)}`}
    />
  );
}
