import { useId } from 'react';
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '@/api/v2/types/administration';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';
import type { TaskFormErrors, TaskFormValues } from '../model/task-form';
import { AssigneeField, ChoiceField } from './task-form-fields';
import { LinkedTo } from './task-link';

/** What a part of the task form reads and writes (the step form and the Edit task dialog share the parts). */
export interface TaskPartProps {
  values: TaskFormValues;
  errors: TaskFormErrors;
  set: (patch: Partial<TaskFormValues>) => void;
}

/** Title (required) and description. */
export function TaskDetailsPart({ values, errors, set, title }: TaskPartProps & { title?: string }) {
  const ids = { title: useId(), description: useId() };
  return (
    <FormPart title={title}>
      <FormField id={ids.title} label="Title" error={errors.title} required className="sm:col-span-2">
        <Input id={ids.title} value={values.title} maxLength={255} onChange={(e) => set({ title: e.target.value })} />
      </FormField>
      <FormField id={ids.description} label="Description" className="sm:col-span-2">
        <Textarea id={ids.description} rows={3} value={values.description} maxLength={5000} onChange={(e) => set({ description: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

export interface AssignmentPartProps extends TaskPartProps {
  title?: string;
  /** the current assignee's name when no longer an active member (kept selectable) */
  assigneeName?: string | null;
  /** a new task: no status chosen means the server's "Open" */
  isNew?: boolean;
}

/** Assignee and priority (required), due date and status; nothing chosen for the user (absence is not a value). */
export function AssignmentPart({ values, errors, set, title, assigneeName, isNew = false }: AssignmentPartProps) {
  const ids = { assignee: useId(), priority: useId(), status: useId() };
  return (
    <FormPart title={title}>
      <AssigneeField id={ids.assignee} value={values.assigneeId} fallbackName={assigneeName} error={errors.assigneeId} disabled={false} onChange={(assigneeId) => set({ assigneeId })} />
      <DateInput label="Due date" value={values.dueDate} onChange={(dueDate) => set({ dueDate })} />
      <ChoiceField<TaskPriority>
        id={ids.priority}
        label="Priority"
        value={values.priority}
        options={TASK_PRIORITIES}
        labels={TASK_PRIORITY_LABELS}
        placeholder="Choose a priority"
        error={errors.priority}
        required
        disabled={false}
        onChange={(priority) => set({ priority })}
      />
      <ChoiceField<TaskStatus>
        id={ids.status}
        label="Status"
        value={values.status}
        options={TASK_STATUSES}
        labels={TASK_STATUS_LABELS}
        placeholder={isNew ? 'Not chosen' : undefined}
        disabled={false}
        onChange={(status) => set({ status })}
      />
    </FormPart>
  );
}

/** "Linked record", only while a link exists: the link once, and Remove link (page 28 ruling 7). */
export function LinkPart({ values, set, rcaActionId }: Pick<TaskPartProps, 'values' | 'set'> & { rcaActionId?: string | null }) {
  const { linkType, linkId } = values;
  if (!linkType) return null;
  return (
    <FormPart title="Linked record">
      <div className="flex min-h-8 flex-wrap items-center gap-3 text-sm sm:col-span-2">
        <LinkedTo task={{ linkType, linkId, rcaActionId: rcaActionId ?? null }} />
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => set({ linkType: '', linkId: '' })}>
          Remove link
        </Button>
      </div>
    </FormPart>
  );
}
