import type { TaskView } from '@/api/v2/types/administration';
import { labelOf, PRIORITY_TONES, resolvedActorText, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_STATUS_TONES } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { StatusIcon } from '@/lib/icons';
import { useTaskDates } from '../model/task-dates';

/** Priority as one neutral classification badge with its word (R-1, owner D20; the tone comes from the shared map). */
export function PriorityBadge({ priority }: { priority: string }) {
  return <StatusBadge tone={toneOf(PRIORITY_TONES, priority)}>{labelOf(TASK_PRIORITY_LABELS, priority)}</StatusBadge>;
}

/** The status in tone, glyph and word from the one shared map (page 27 ruling 13). */
export function TaskStatusBadge({ status }: { status: string }) {
  const tone = toneOf(TASK_STATUS_TONES, status);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(TASK_STATUS_LABELS, status)}
    </StatusBadge>
  );
}

/** The server's overdue verdict as the shared warning badge (owner D17; the RCA actions' look). */
export function TaskOverdueBadge() {
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="task-overdue">
      Overdue
    </StatusBadge>
  );
}

/** The due plant day in the short form, then "Overdue" when the server says so (page 27 ruling 14). */
export function DueDate({ task, dueText }: { task: TaskView; dueText: (iso: string | null | undefined) => string }) {
  if (!task.dueDate) return <span className="text-muted-foreground">No due date</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="whitespace-nowrap">{dueText(task.dueDate)}</span>
      {task.overdue && <TaskOverdueBadge />}
    </span>
  );
}

/**
 * The task's label row under its title (as the action page): status, Overdue (a warning), priority, the due plant day and
 * the assignee, each once; the page's cards hold the rest.
 */
export function TaskLabels({ task }: { task: TaskView }) {
  const { dueText } = useTaskDates();
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="task-labels">
      <TaskStatusBadge status={task.status} />
      {task.overdue && <TaskOverdueBadge />}
      <PriorityBadge priority={task.priority} />
      <StatusBadge tone="neutral" data-testid="task-due">
        {task.dueDate ? `Due ${dueText(task.dueDate)}` : 'No due date'}
      </StatusBadge>
      <StatusBadge tone="neutral" data-testid="task-assignee">
        {`Assignee ${resolvedActorText(task.assigneeId, task.assigneeName)}`}
      </StatusBadge>
    </div>
  );
}
