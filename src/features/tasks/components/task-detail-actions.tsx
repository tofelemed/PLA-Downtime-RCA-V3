import { useNavigate } from 'react-router-dom';
import { useCompleteTask, useDeleteTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { isCompletable } from '../model/task-status';

const DIRTY_REASON = 'Save or cancel your changes first.';
const DIRTY_REASON_ID = 'task-complete-reason';

/**
 * "Mark complete" in the card head (page 28 ruling 8), for open and in-progress tasks, without a dialog as before. While
 * the form has unsaved edits it stays focusable but does nothing and says why: completing reloads the task and would
 * drop the typing.
 */
export function MarkCompleteButton({ task, dirty }: { task: TaskView; dirty: boolean }) {
  const complete = useCompleteTask();
  const feedback = useCommandFeedback();
  if (!isCompletable(task)) return null;
  const run = () => {
    if (dirty || complete.isPending) return;
    void feedback(() => complete.submit(task.id), 'Task completed').catch(() => undefined);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-disabled={dirty || undefined}
        aria-describedby={dirty ? DIRTY_REASON_ID : undefined}
        title={dirty ? DIRTY_REASON : undefined}
        className={cn(dirty && 'cursor-not-allowed opacity-50')}
        disabled={complete.isPending}
        onClick={run}
      >
        <ActionIcon.approve aria-hidden="true" />
        Mark complete
      </Button>
      <DisabledReason id={DIRTY_REASON_ID} reason={dirty ? DIRTY_REASON : null} />
    </span>
  );
}

/** "Delete task" at the foot's far end (ruling 9): the same confirm words; afterwards the page returns to `back`. */
export function DeleteTaskButton({ task, back }: { task: TaskView; back: string }) {
  const navigate = useNavigate();
  const remove = useDeleteTask();
  const feedback = useCommandFeedback();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="destructive">
          <ActionIcon.delete aria-hidden="true" />
          Delete task
        </Button>
      }
      title={`Delete "${task.title}"?`}
      description="The task is removed for good. Mark it cancelled instead to keep a record."
      confirmLabel="Delete task"
      destructive
      onConfirm={async () => {
        await feedback(() => remove.submit(task.id), 'Task deleted');
        navigate(back);
      }}
    />
  );
}
