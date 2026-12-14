import { useId, useMemo } from 'react';
import { useUpdateTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { useToast } from '@/hooks/use-toast';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formOfTask, toUpdateTask, type TaskFormValues } from '../model/task-form';
import { TASK_MESSAGES } from '../model/task-messages';
import { AssignmentPart, LinkPart, TaskDetailsPart } from './task-form';
import { useTaskFormState } from './use-task-form-state';

const NOTHING_CHANGED = 'Change a field first.';

/**
 * Edit task (owner 15 Dec: Edit in the header opens a dialog on DialogShell): Task · Assignment · Linked record (with
 * Remove link), the same checks; only the changed fields are sent (PATCH, unchanged). A refusal stays inline above the
 * buttons with the typing kept; Save says why it is closed.
 */
export function TaskEditDialog({ task, onClose }: { task: TaskView; onClose: () => void }) {
  const dates = usePlantDates();
  const update = useUpdateTask();
  const { toast } = useToast();
  const formId = useId();
  const reasonId = useId();
  const original = useMemo(() => formOfTask(task, dates.dayOf), [task, dates]);
  const submit = async (values: TaskFormValues) => {
    const body = toUpdateTask(values, original, dates.endOfDay);
    if (Object.keys(body).length > 0) {
      await update.submit({ id: task.id, body });
      toast({ title: 'Task updated' });
    }
    onClose();
  };
  const form = useTaskFormState(original, submit, false);
  const reason = form.dirty ? null : NOTHING_CHANGED;
  const footer = (
    <>
      <DisabledReason id={reasonId} reason={reason} />
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" form={formId} disabled={reason !== null || form.busy} aria-describedby={reason ? reasonId : undefined} aria-busy={form.busy || undefined} data-testid="save-task-edit">
        {form.busy ? 'Saving…' : 'Save changes'}
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => (open ? undefined : onClose())} size="md" title="Edit task" subtitle={task.title} footer={footer} testId="task-edit-form">
      <form id={formId} onSubmit={(event) => void form.submit(event)} noValidate>
        <fieldset className="min-w-0 space-y-4" disabled={form.busy}>
          <TaskDetailsPart title="Task" values={form.values} errors={form.errors} set={form.set} />
          <AssignmentPart title="Assignment and status" values={form.values} errors={form.errors} set={form.set} assigneeName={task.assigneeName} />
          <LinkPart values={form.values} set={form.set} rcaActionId={task.rcaActionId} />
          {form.refusal !== null && <FriendlyErrorAlert error={form.refusal} context={TASK_MESSAGES} />}
        </fieldset>
      </form>
    </DialogShell>
  );
}
