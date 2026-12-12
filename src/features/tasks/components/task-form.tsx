import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import type { TaskFormValues } from '../model/task-form';
import { taskFormHelp } from '../model/task-help';
import { TASK_MESSAGES } from '../model/task-messages';
import { useTaskReturn } from '../model/task-return';
import { AssigneeField, ChoiceField } from './task-form-fields';
import { LinkedTo } from './task-link';
import { useTaskFormState, type TaskFormState } from './use-task-form-state';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** The card head of an existing task (page 28 rulings 4, 6, 8): the Overdue badge, the meta line, Mark complete. */
export interface TaskFormHead {
  badge?: ReactNode;
  meta?: ReactNode;
  /** the head's actions, told whether the form has unsaved edits */
  actions?: (dirty: boolean) => ReactNode;
}

export interface TaskFormProps {
  initial: TaskFormValues;
  /** the current assignee's name when it is no longer an active member (kept selectable) */
  assigneeName?: string | null;
  /** the investigation action the task carries, for the link's target */
  rcaActionId?: string | null;
  readOnly: boolean;
  mode: 'create' | 'edit';
  onSubmit: (values: TaskFormValues) => Promise<unknown>;
  head?: TaskFormHead;
  /** the foot's far end (Delete task, ruling 9) */
  end?: ReactNode;
}

const SUBMIT_WORDS = { create: ['Create task', 'Creating…'], edit: ['Save changes', 'Saving…'] } as const;

function TaskPart({ form, readOnly }: { form: TaskFormState; readOnly: boolean }) {
  const ids = { title: useId(), description: useId() };
  return (
    <FormPart title="Task">
      <FormField id={ids.title} label="Title" error={form.errors.title} required className="sm:col-span-2">
        <Input id={ids.title} value={form.values.title} disabled={readOnly} onChange={(e) => form.set({ title: e.target.value })} />
      </FormField>
      <FormField id={ids.description} label="Description" className="sm:col-span-2">
        <Textarea id={ids.description} rows={3} value={form.values.description} disabled={readOnly} onChange={(e) => form.set({ description: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

function AssignmentPart({ form, readOnly, assigneeName }: { form: TaskFormState; readOnly: boolean; assigneeName?: string | null }) {
  const ids = { assignee: useId(), priority: useId(), status: useId() };
  const { values, set } = form;
  return (
    <FormPart title="Assignment and status">
      <AssigneeField id={ids.assignee} value={values.assigneeId} fallbackName={assigneeName} error={form.errors.assigneeId} disabled={readOnly} onChange={(assigneeId) => set({ assigneeId })} />
      <DateInput label="Due date" value={values.dueDate} disabled={readOnly} onChange={(dueDate) => set({ dueDate })} />
      <ChoiceField<TaskPriority> id={ids.priority} label="Priority" value={values.priority} options={TASK_PRIORITIES} labels={TASK_PRIORITY_LABELS} disabled={readOnly} onChange={(priority) => set({ priority })} />
      <ChoiceField<TaskStatus> id={ids.status} label="Status" value={values.status} options={TASK_STATUSES} labels={TASK_STATUS_LABELS} disabled={readOnly} onChange={(status) => set({ status })} />
    </FormPart>
  );
}

/** "Linked record", only while a link exists: the link once, with the exit glyph, and Remove link for writers (ruling 7). */
function LinkPart({ form, readOnly, rcaActionId }: { form: TaskFormState; readOnly: boolean; rcaActionId?: string | null }) {
  const { linkType, linkId } = form.values;
  if (!linkType) return null;
  return (
    <FormPart title="Linked record">
      <div className="flex min-h-10 flex-wrap items-center gap-3 text-sm sm:col-span-2">
        <LinkedTo task={{ linkType, linkId, rcaActionId: rcaActionId ?? null }} />
        {!readOnly && (
          <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => form.set({ linkType: '', linkId: '' })}>
            Remove link
          </Button>
        )}
      </div>
    </FormPart>
  );
}

/** Writers: the primary button ("Creating…" / "Saving…" while busy), Cancel back to the opener, Delete at the far end. */
function FormFoot({ form, readOnly, mode, end }: { form: TaskFormState; readOnly: boolean; mode: TaskFormProps['mode']; end?: ReactNode }) {
  const back = useTaskReturn();
  const [idle, busy] = SUBMIT_WORDS[mode];
  if (readOnly) {
    return (
      <div className="border-t pt-3" data-testid="task-form-foot">
        <Link to={back.to} className={cn(LINK_CLASS, 'text-sm font-medium')}>
          {back.label}
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-3" data-testid="task-form-foot">
      <Button type="submit" disabled={form.busy} aria-busy={form.busy || undefined}>
        {form.busy ? busy : idle}
      </Button>
      <Button asChild variant="outline">
        <Link to={back.to}>Cancel</Link>
      </Button>
      {end && <div className="w-full sm:ms-auto sm:w-auto">{end}</div>}
    </div>
  );
}

/**
 * The task form (page 28 rulings 3–20): one report card "Details" with its help, the meta line and the head's actions;
 * the titled parts Task · Assignment and status · Linked record; a refusal inline above the buttons; the foot. Fields,
 * ids, defaults, checks and payloads are unchanged.
 */
export function TaskForm({ initial, assigneeName, rcaActionId, readOnly, mode, onSubmit, head, end }: TaskFormProps) {
  const form = useTaskFormState(initial, onSubmit, readOnly);
  const actions = (
    <>
      <ReadOnlyHint />
      {head?.actions?.(form.dirty)}
    </>
  );
  return (
    <Section framed title="Details" help={taskFormHelp()} titleAside={head?.badge} description={head?.meta} actions={actions} className="max-w-3xl">
      <form onSubmit={(event) => void form.submit(event)} className="space-y-4" noValidate>
        <TaskPart form={form} readOnly={readOnly} />
        <AssignmentPart form={form} readOnly={readOnly} assigneeName={assigneeName} />
        <LinkPart form={form} readOnly={readOnly} rcaActionId={rcaActionId} />
        {form.refusal !== null && <FriendlyErrorAlert error={form.refusal} context={TASK_MESSAGES} />}
        <FormFoot form={form} readOnly={readOnly} mode={mode} end={end} />
      </form>
    </Section>
  );
}
