import type { QueueItemView } from '@/api/v2/types/period-sla';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';
import { queuePeriodText, type YearRule } from './model/queue-links';
import type { QueueGroupKey } from './my-queue-groups';
import { QueueDueCell, QueuePeriodLink, QueueTaskBadge } from './queue-cells';

type Row = QueueItemView;

export interface QueueColumnOptions {
  /** from 640 px: To do · Period · Due; below, one stacked column (ruling 10) */
  wide: boolean;
  dateOpts: DateDisplayOptions;
  withYear: YearRule;
  /** the group the table shows: the Overdue group says Overdue in its heading, so its rows do not (ruling 5) */
  group: QueueGroupKey;
}

/** The queue's columns for one group's table (page 36 rulings 6–8, 10). */
export function queueColumns({ wide, dateOpts, withYear, group }: QueueColumnOptions): DataTableColumn<Row>[] {
  const text = (row: Row) => queuePeriodText(row, dateOpts, withYear);
  const due = (row: Row) => formatShortDateTime(row.dueAt, dateOpts, withYear(row.dueAt));
  if (!wide) {
    const cell = (row: Row) => (
      <StackedCell
        testId="queue-row"
        attributes={{ 'data-period-id': row.periodId }}
        lines={[
          { parts: [<QueuePeriodLink key="period" row={row} text={text(row)} />], tone: 'strong' },
          { parts: [], badge: <QueueTaskBadge row={row} /> },
          { parts: [<QueueDueCell key="due" row={row} due={due(row)} group={group} stacked />] },
        ]}
      />
    );
    return [{ id: 'period', header: 'Period', cell }];
  }
  return [
    { id: 'task', header: 'To do', cell: (row) => <QueueTaskBadge row={row} /> },
    {
      id: 'period',
      header: 'Period',
      cell: (row) => (
        <span data-testid="queue-row" data-period-id={row.periodId}>
          <QueuePeriodLink row={row} text={text(row)} />
        </span>
      ),
    },
    { id: 'due', header: 'Due', cell: (row) => <QueueDueCell row={row} due={due(row)} group={group} /> },
  ];
}
