import type { ApprovalItem } from '@/api/v2/types/approvals';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ChangeHeadline } from './changes/change-headline';
import { RecordCell, RowActions } from './approval-row-cells';
import { hasRowActions } from './model/row-actions';
import { ApprovalStateBadge } from './approval-state-cell';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { isWaitingForRecompute, WAITING_FOR_RECOMPUTE } from './model/waiting-for-recompute';
import { approvalTitleText, type TitleDates } from './model/approval-titles';

export interface InboxFormat {
  /** from 640 px a table; below, one stacked column */
  wide: boolean;
  titleDates: TitleDates;
  shortDateTime: (iso: string) => string;
}

const unitOf = (item: ApprovalItem) => item.unitName ?? 'Plant-wide';
/** The record's state; a stale submission reads "Waiting for recompute", neutral: nobody decides it here (owner P02 D11). */
function stateOf(item: ApprovalItem) {
  if (!isWaitingForRecompute(item)) return <ApprovalStateBadge kind={item.kind} state={item.state} />;
  return (
    <StatusBadge tone="neutral" data-testid="approval-state" data-state={item.state}>
      {WAITING_FOR_RECOMPUTE}
    </StatusBadge>
  );
}

/** One stacked phone row: title, change, unit · created, the state, then the decisions. */
function stackedColumn(format: InboxFormat): DataTableColumn<ApprovalItem> {
  const cell = (item: ApprovalItem) => (
    <StackedCell
      testId="approval-stacked-row"
      lines={[
        { parts: [approvalTitleText(item.title, format.titleDates, item.kind)], tone: 'strong' },
        { parts: item.headline ? [<ChangeHeadline key="headline" field={item.headline} />] : [] },
        { parts: [unitOf(item), format.shortDateTime(item.createdAt)], tone: 'muted', keepWhole: true },
        { parts: [], badge: stateOf(item) },
      ]}
      action={<RowActions item={item} />}
    />
  );
  return { id: 'record', header: 'Record', cell };
}

/**
 * The inbox columns, the Dashboard's compact table look (owner P01): Record · Unit · Created (short plant time, no
 * zone) · State · Decide, plain cells; one stacked column below 640 px.
 */
export function approvalColumns(format: InboxFormat, rows: readonly ApprovalItem[] = []): DataTableColumn<ApprovalItem>[] {
  if (!format.wide) return [stackedColumn(format)];
  const columns: DataTableColumn<ApprovalItem>[] = [
    { id: 'record', header: 'Record', width: '36%', cell: (item) => <RecordCell item={item} dates={format.titleDates} /> },
    { id: 'scope', header: 'Unit', width: '14%', cell: unitOf },
    { id: 'created', header: 'Created', width: '12%', nowrap: true, cell: (item) => format.shortDateTime(item.createdAt) },
    { id: 'state', header: 'State', width: '14%', cell: stateOf },
  ];
  // no row can be decided from the list (every decision needs its own page): no empty Decide column
  if (rows.some(hasRowActions)) columns.push({ id: 'actions', header: 'Decide', width: '24%', cell: (item) => <RowActions item={item} /> });
  return columns;
}
