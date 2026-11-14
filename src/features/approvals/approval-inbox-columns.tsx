import type { ApprovalItem } from '@/api/v2/types/approvals';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ChangeHeadline } from './changes/change-headline';
import { ApprovalTitleLink, RecordCell, RowActions } from './approval-row-cells';
import { ApprovalStateBadge } from './approval-state-cell';
import type { TitleDates } from './model/approval-titles';

export interface InboxFormat {
  /** from 640 px a table; below, one stacked column (ruling 15) */
  wide: boolean;
  titleDates: TitleDates;
  shortDateTime: (iso: string) => string;
  /** the inbox address the approval page returns to (ruling 18) */
  returnTo: string;
}

interface Options {
  format: InboxFormat;
  /** the group's rows differ in state: a State column (or line), else the state sits in the group's heading (ruling 6) */
  mixed: boolean;
}

const unitOf = (item: ApprovalItem) => item.unitName ?? 'Plant-wide';

/** One stacked phone row: title, change, unit · created, the state in a mixed group, then the decisions (ruling 15). */
function stackedColumn({ format, mixed }: Options): DataTableColumn<ApprovalItem> {
  const cell = (item: ApprovalItem) => (
    <StackedCell
      testId="approval-stacked-row"
      lines={[
        { parts: [<ApprovalTitleLink key="title" item={item} dates={format.titleDates} returnTo={format.returnTo} />], tone: 'strong' },
        { parts: item.headline ? [<ChangeHeadline key="headline" field={item.headline} />] : [] },
        { parts: [unitOf(item), format.shortDateTime(item.createdAt)], tone: 'muted', keepWhole: true },
        { parts: [], badge: mixed ? <ApprovalStateBadge kind={item.kind} state={item.state} /> : undefined },
      ]}
      action={<RowActions item={item} />}
    />
  );
  return { id: 'record', header: 'What needs approval', cell };
}

/**
 * The columns of one group's table (page 41 rulings 8, 13, 15): What needs approval · Unit · Created (short plant time,
 * no zone) · State (mixed groups only) · Decide, at fixed widths so the groups line up; one stacked column below 640 px.
 */
export function approvalColumns({ format, mixed }: Options): DataTableColumn<ApprovalItem>[] {
  if (!format.wide) return [stackedColumn({ format, mixed })];
  const widths = mixed ? ['32%', '13%', '14%', '12%', '29%'] : ['38%', '14%', '14%', '34%'];
  const state: DataTableColumn<ApprovalItem>[] = mixed
    ? [{ id: 'state', header: 'State', width: widths[3], cell: (item) => <ApprovalStateBadge kind={item.kind} state={item.state} /> }]
    : [];
  return [
    { id: 'record', header: 'What needs approval', width: widths[0], cell: (item) => <RecordCell item={item} dates={format.titleDates} returnTo={format.returnTo} /> },
    { id: 'scope', header: 'Unit', width: widths[1], cell: unitOf },
    { id: 'created', header: 'Created', width: widths[2], nowrap: true, cell: (item) => format.shortDateTime(item.createdAt) },
    ...state,
    { id: 'actions', header: 'Decide', width: widths.at(-1), cell: (item) => <RowActions item={item} /> },
  ];
}
