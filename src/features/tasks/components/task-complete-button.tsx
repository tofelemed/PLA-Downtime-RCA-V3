import { useState } from 'react';
import { useCompleteTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { IconButton } from '@/features/ux-kit/icon-button';
import { ActionIcon } from '@/lib/icons';
import { isCompletable } from '../model/task-status';

export interface CompleteButtonProps {
  task: TaskView;
  /** `icon` (default): the row's icon button; `button`: "Mark complete" in words, for a stacked phone row (ruling 19) */
  variant?: 'icon' | 'button';
}

/** "Mark complete" for an open or in-progress task, asking first; its clicks never open the row. */
export function CompleteButton({ task, variant = 'icon' }: CompleteButtonProps) {
  const complete = useCompleteTask();
  const feedback = useCommandFeedback();
  const [open, setOpen] = useState(false);
  if (!isCompletable(task)) return null;
  return (
    // the dialog renders in a portal, but its clicks still bubble through React to the row's open handler
    <span onClick={(event) => event.stopPropagation()}>
      {variant === 'button' ? (
        <Button type="button" size="sm" variant="outline" disabled={complete.isPending} onClick={() => setOpen(true)}>
          <ActionIcon.approve aria-hidden="true" />
          Mark complete
        </Button>
      ) : (
        <IconButton icon={ActionIcon.approve} label={`Mark "${task.title}" complete`} disabled={complete.isPending} onClick={() => setOpen(true)} />
      )}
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
