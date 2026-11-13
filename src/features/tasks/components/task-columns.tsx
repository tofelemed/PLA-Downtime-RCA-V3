import type { TaskView } from '@/api/v2/types/administration';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { DueDate, PriorityBadge, TaskStatusBadge } from './task-badges';
import { CompleteButton } from './task-complete-button';
import { LinkedTo } from './task-link';
import { TaskStackedCell } from './task-stacked-cell';

export interface TaskColumnOptions {
  /** the due instant as its short plant day */
  dueText: (iso: string | null | undefined) => string;
  /** adds "Mark complete" (writers) */
  canWrite: boolean;
  /** from 640 px every column; below it one stacked column (page 27 ruling 16) */
  wide: boolean;
  /** false on My work › Tasks, where every task is the reader's own */
  withAssignee: boolean;
}

/** The title and the description's first line, truncated, its whole text on hover and in the cell (ruling 11). */
function taskCell(task: TaskView) {
  return (
    <div className="min-w-0 max-w-md">
      <p className="font-medium">{task.title}</p>
      {task.description && (
        <p className="truncate text-xs text-muted-foreground" title={task.description}>
          {task.description}
        </p>
      )}
    </div>
  );
}

function wideColumns({ dueText, canWrite, withAssignee }: TaskColumnOptions): DataTableColumn<TaskView>[] {
  const columns: DataTableColumn<TaskView>[] = [
    { id: 'title', header: 'Task', cell: taskCell },
    { id: 'assignee', header: 'Assignee', cell: (task) => resolvedActorText(task.assigneeId, task.assigneeName) },
    { id: 'priority', header: 'Priority', cell: (task) => <PriorityBadge priority={task.priority} />, nowrap: true },
    { id: 'status', header: 'Status', cell: (task) => <TaskStatusBadge status={task.status} />, nowrap: true },
    { id: 'due', header: 'Due', cell: (task) => <DueDate task={task} dueText={dueText} />, nowrap: true },
    { id: 'link', header: 'Linked to', cell: (task) => <LinkedTo task={task} /> },
  ];
  if (canWrite) {
    columns.push({ id: 'complete', header: <span className="sr-only">Complete</span>, headerLabel: 'Complete', cell: (task) => <CompleteButton task={task} /> });
  }
  return withAssignee ? columns : columns.filter((column) => column.id !== 'assignee');
}

/**
 * Columns of the task tables (the Tasks page and My work › Tasks, page 36): Task · Assignee · Priority · Status · Due ·
 * Linked to · Complete from 640 px; below it one column of stacked rows with every fact kept.
 */
export function taskColumns(options: TaskColumnOptions): ReadonlyArray<DataTableColumn<TaskView>> {
  if (options.wide) return wideColumns(options);
  const { dueText, canWrite, withAssignee } = options;
  return [{ id: 'title', header: 'Task', cell: (task) => <TaskStackedCell task={task} dueText={dueText} canWrite={canWrite} withAssignee={withAssignee} /> }];
}
