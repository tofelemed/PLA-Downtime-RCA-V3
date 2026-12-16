import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompleteTask, useDeleteTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { isCompletable } from '../model/task-status';

/** "Mark complete", the header's primary on an open or in-progress task, without a dialog as before (page 28 ruling 8). */
function MarkCompleteButton({ task }: { task: TaskView }) {
  const complete = useCompleteTask();
  const feedback = useCommandFeedback();
  const run = () => void feedback(() => complete.submit(task.id), 'Task completed').catch(() => undefined);
  return (
    <Button type="button" disabled={complete.isPending} onClick={run} data-testid="task-mark-complete">
      Mark complete
    </Button>
  );
}

/**
 * "More" in the task page header (as the action page): "Delete task…", asking first with the same words; afterwards the
 * page returns to `back` (ruling 9).
 */
function TaskMoreMenu({ task, back }: { task: TaskView; back: string }) {
  const navigate = useNavigate();
  const remove = useDeleteTask();
  const feedback = useCommandFeedback();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="secondary" data-testid="task-more">
            More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem data-testid="task-delete" onSelect={() => setConfirming(true)}>
            Delete task…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete "${task.title}"?`}
        description="The task is removed for good. Mark it cancelled instead to keep a record."
        confirmLabel="Delete task"
        destructive
        onConfirm={async () => {
          await feedback(() => remove.submit(task.id), 'Task deleted');
          navigate(back);
        }}
      />
    </>
  );
}

export interface TaskHeaderActionsProps {
  task: TaskView;
  /** where Delete returns to (the opener) */
  back: string;
  onEdit: () => void;
}

/**
 * The task page's header actions (owner 16 Dec, as the action page): More (Delete task…) and Edit grey, Mark complete primary at
 * the far right while the task is open or in progress. Writers only (every role that is not read-only); readers get none.
 */
export function TaskHeaderActions({ task, back, onEdit }: TaskHeaderActionsProps) {
  const { canWriteTasks } = useCapabilities();
  if (!canWriteTasks) return null;
  return (
    <>
      <TaskMoreMenu task={task} back={back} />
      <Button type="button" variant="secondary" onClick={onEdit} data-testid="task-edit">
        Edit
      </Button>
      {isCompletable(task) && <MarkCompleteButton task={task} />}
    </>
  );
}
