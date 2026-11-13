import type { TaskView } from '@/api/v2/types/administration';
import { StackedCell, type StackedLine } from '@/features/ux-kit/data-table';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { PriorityBadge, TaskOverdueBadge, TaskStatusBadge } from './task-badges';
import { isCompletable } from '../model/task-status';
import { CompleteButton } from './task-complete-button';
import { LinkedTo } from './task-link';

export interface TaskStackedCellProps {
  task: TaskView;
  dueText: (iso: string | null | undefined) => string;
  canWrite: boolean;
  /** false on My work, where every task is the reader's own */
  withAssignee: boolean;
}

/** Line 3: the assignee and the due day, with the Overdue badge after them. */
function assignmentLine(task: TaskView, dueText: TaskStackedCellProps['dueText'], withAssignee: boolean): StackedLine {
  const due = task.dueDate ? dueText(task.dueDate) : <span className="text-muted-foreground">No due date</span>;
  const parts = withAssignee ? [resolvedActorText(task.assigneeId, task.assigneeName), due] : [due];
  return { parts, badge: task.overdue ? <TaskOverdueBadge /> : undefined, keepWhole: true };
}

function badgesOf(task: TaskView) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <PriorityBadge priority={task.priority} />
      <TaskStatusBadge status={task.status} />
    </span>
  );
}

/**
 * One task as stacked lines below 640 px (page 27 ruling 16, X16): title, the description's first line, assignee and due
 * day with Overdue, priority and status, the linked record, then "Mark complete" for writers on open rows.
 */
export function TaskStackedCell({ task, dueText, canWrite, withAssignee }: TaskStackedCellProps) {
  const description = task.description ? (
    <span className="line-clamp-1 break-words" title={task.description}>
      {task.description}
    </span>
  ) : null;
  const lines: StackedLine[] = [
    { parts: [task.title], tone: 'strong' },
    { parts: description ? [description] : [], tone: 'muted' },
    assignmentLine(task, dueText, withAssignee),
    { parts: [], badge: badgesOf(task) },
    { parts: task.linkType ? [<LinkedTo key="link" task={task} />] : [] },
  ];
  const action = canWrite && isCompletable(task) ? <CompleteButton task={task} variant="button" /> : undefined;
  return <StackedCell testId="task-stacked" lines={lines} action={action} />;
}
