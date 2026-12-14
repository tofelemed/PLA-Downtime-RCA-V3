import { useState } from 'react';
import { useCompleteTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { isCompletable } from '../model/task-status';

export interface CompleteButtonProps {
  task: TaskView;
  /** `row` (default): named for its task, for a table row; `button`: for a stacked phone row (ruling 19) */
  variant?: 'row' | 'button';
}

/**
 * "Mark complete" for an open or in-progress task, a grey button sized by its place (table row 24 px), asking first; its
 * clicks never open the row.
 */
export function CompleteButton({ task, variant = 'row' }: CompleteButtonProps) {
  const complete = useCompleteTask();
  const feedback = useCommandFeedback();
  const [open, setOpen] = useState(false);
  if (!isCompletable(task)) return null;
  return (
    // the dialog renders in a portal, but its clicks still bubble through React to the row's open handler
    <span onClick={(event) => event.stopPropagation()}>
      <Button
        type="button"
        variant="secondary"
        aria-label={variant === 'row' ? `Mark "${task.title}" complete` : undefined}
        disabled={complete.isPending}
        onClick={() => setOpen(true)}
      >
        Mark complete
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Mark "${task.title}" complete?`}
        description="The task is closed for its assignee and leaves the open and overdue counts."
        confirmLabel="Mark complete"
        onConfirm={() => feedback(() => complete.submit(task.id), 'Task completed')}
      />
    </span>
  );
}
