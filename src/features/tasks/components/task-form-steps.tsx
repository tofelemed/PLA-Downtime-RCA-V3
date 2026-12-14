import type { FormStep } from '@/features/ux-kit/step-form';
import { TASK_FORM_MESSAGES, type TaskFormValues } from '../model/task-form';
import { AssignmentPart, LinkPart, TaskDetailsPart } from './task-form';
import { TaskFormReview } from './task-form-review';

export interface TaskStepsProps {
  values: TaskFormValues;
  set: (patch: Partial<TaskFormValues>) => void;
}

const NO_ERRORS = {};

/** The first missing required value of a step, as its closed Next says it. */
const missingOf = (checks: readonly [boolean, string][]): string | null => checks.find(([missing]) => missing)?.[1] ?? null;

/**
 * The three steps of New task (owner 13 Dec step forms; 15 Dec Reliability brief): Task (title, description and the
 * link it was opened with) · Assignment (assignee, due date, priority, status — none preset) · Review, which sends.
 */
export function taskFormSteps({ values, set }: TaskStepsProps): FormStep[] {
  const noTitle = missingOf([[values.title.trim() === '', TASK_FORM_MESSAGES.title]]);
  const noAssignment = missingOf([
    [!values.assigneeId, TASK_FORM_MESSAGES.assigneeId],
    [!values.priority, TASK_FORM_MESSAGES.priority],
  ]);
  const task = (
    <div className="space-y-4">
      <TaskDetailsPart values={values} errors={NO_ERRORS} set={set} />
      <LinkPart values={values} set={set} />
    </div>
  );
  return [
    { key: 'task', label: 'Task', content: task, blockedReason: noTitle },
    { key: 'assignment', label: 'Assignment', content: <AssignmentPart values={values} errors={NO_ERRORS} set={set} isNew />, blockedReason: noAssignment },
    { key: 'review', label: 'Review', content: <TaskFormReview values={values} />, blockedReason: noTitle ?? noAssignment },
  ];
}
