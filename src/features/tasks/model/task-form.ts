import type {
  CreateTaskInput,
  TaskLinkType,
  TaskPriority,
  TaskStatus,
  TaskView,
  UpdateTaskInput,
} from '@/api/v2/types/administration';
import { TASK_LINK_TYPES } from '@/api/v2/types/administration';

/**
 * The task form as typed; the due date is a plant-calendar day (`YYYY-MM-DD`) or empty. A new task starts with no
 * assignee, priority or status (absence is not a value): the server requires the assignee and the priority, and stores
 * "Open" when no status is sent.
 */
export interface TaskFormValues {
  title: string;
  description: string;
  assigneeId: string;
  priority: TaskPriority | '';
  status: TaskStatus | '';
  dueDate: string;
  linkType: TaskLinkType | '';
  linkId: string;
}

export type TaskFormErrors = Partial<Record<'title' | 'assigneeId' | 'priority', string>>;

export const TASK_FORM_MESSAGES = {
  title: 'Enter a title.',
  assigneeId: 'Choose who does it.',
  priority: 'Choose a priority.',
} as const;

export const EMPTY_TASK_FORM: TaskFormValues = {
  title: '',
  description: '',
  assigneeId: '',
  priority: '',
  status: '',
  dueDate: '',
  linkType: '',
  linkId: '',
};

const isLinkType = (value: string | null | undefined): value is TaskLinkType =>
  Boolean(value) && (TASK_LINK_TYPES as readonly string[]).includes(value as string);

/** A new task, empty but for a link from another screen (`/tasks/new?linkType=RCA&linkId=…`). */
export function newTaskForm(linkType: string | null, linkId: string | null): TaskFormValues {
  const linked = isLinkType(linkType) && linkId ? { linkType, linkId } : {};
  return { ...EMPTY_TASK_FORM, ...linked };
}

/** `dueToDay` turns the stored instant into the plant day shown in the date field. */
export function formOfTask(task: TaskView, dueToDay: (iso: string) => string): TaskFormValues {
  return {
    title: task.title,
    description: task.description ?? '',
    assigneeId: task.assigneeId,
    priority: task.priority as TaskPriority,
    status: task.status as TaskStatus,
    dueDate: task.dueDate ? dueToDay(task.dueDate) : '',
    linkType: isLinkType(task.linkType) ? task.linkType : '',
    linkId: task.linkId ?? '',
  };
}

export function validateTaskForm(values: TaskFormValues): TaskFormErrors {
  const errors: TaskFormErrors = {};
  if (!values.title.trim()) errors.title = TASK_FORM_MESSAGES.title;
  if (!values.assigneeId) errors.assigneeId = TASK_FORM_MESSAGES.assigneeId;
  if (!values.priority) errors.priority = TASK_FORM_MESSAGES.priority;
  return errors;
}

/**
 * `dayToInstant` turns the plant day into the instant the task is due (end of that day, plant time). Call it on checked
 * values (`validateTaskForm`): a missing priority throws rather than send a value nobody chose.
 */
export function toCreateTask(values: TaskFormValues, dayToInstant: (day: string) => string): CreateTaskInput {
  const { priority } = values;
  if (!priority) throw new Error(TASK_FORM_MESSAGES.priority);
  return {
    title: values.title.trim(),
    ...(values.description.trim() ? { description: values.description.trim() } : {}),
    assigneeId: values.assigneeId,
    priority,
    ...(values.status ? { status: values.status } : {}),
    ...(values.dueDate ? { dueDate: dayToInstant(values.dueDate) } : {}),
    ...(values.linkType && values.linkId ? { linkType: values.linkType, linkId: values.linkId } : {}),
  };
}

/** A choice that changed; an empty choice is never a change (absence is not a value). */
const chosenChange = <T extends string>(next: T | '', before: T | ''): T | undefined => (next && next !== before ? next : undefined);

/** Only what changed; clearing the description, due date or link sends null. */
export function toUpdateTask(values: TaskFormValues, original: TaskFormValues, dayToInstant: (day: string) => string): UpdateTaskInput {
  const input: UpdateTaskInput = {};
  if (values.title.trim() !== original.title) input.title = values.title.trim();
  if (values.description.trim() !== original.description) input.description = values.description.trim() || null;
  if (values.assigneeId !== original.assigneeId) input.assigneeId = values.assigneeId;
  const priority = chosenChange(values.priority, original.priority);
  if (priority) input.priority = priority;
  const status = chosenChange(values.status, original.status);
  if (status) input.status = status;
  if (values.dueDate !== original.dueDate) input.dueDate = values.dueDate ? dayToInstant(values.dueDate) : null;
  if (!values.linkType && original.linkType) input.linkType = null;
  return input;
}
