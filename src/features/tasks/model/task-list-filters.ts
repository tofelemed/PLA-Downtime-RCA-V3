import type { TaskFilters } from '@/api/v2/queries/administration-tasks';
import type { TaskSummaryView } from '@/api/v2/types/administration';
import { ALL } from '@/features/admin/shared/filter-select';
import { labelOf, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';

/** The Tasks page's URL keys and their defaults (a default is left out of the URL). */
export const TASK_LIST_DEFAULTS = { q: '', status: ALL, priority: ALL, mine: '', overdue: '' } as const;

export type TaskListValues = Record<keyof typeof TASK_LIST_DEFAULTS, string>;

/** A KPI card of the Tasks page: one per figure of the summary, All tasks first (page 27 rulings 9, 10). */
export type TaskTileKey = 'all' | Exclude<keyof TaskSummaryView, 'total' | 'asOf'>;

/** The card-head selects' values, "all" first; each reads its own words (`statusWord`, `priorityWord`, `dueWord`). */
export const TASK_STATUS_VALUES: readonly string[] = [ALL, ...Object.keys(TASK_STATUS_LABELS)];
export const TASK_PRIORITY_VALUES: readonly string[] = [ALL, ...Object.keys(TASK_PRIORITY_LABELS)];
export const TASK_DUE_VALUES: readonly string[] = ['', '1'];

export const statusWord = (value: string) => (value === ALL ? 'All statuses' : labelOf(TASK_STATUS_LABELS, value));
export const priorityWord = (value: string) => (value === ALL ? 'All priorities' : labelOf(TASK_PRIORITY_LABELS, value));
export const dueWord = (value: string) => (value === '1' ? 'Overdue only' : 'Any due date');

/** The status each status card lists; the Overdue card lists by Overdue only instead. */
const TILE_STATUS: Readonly<Record<Exclude<TaskTileKey, 'all' | 'overdue'>, string>> = {
  open: 'Open',
  inProgress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function toFilters(values: TaskListValues): TaskFilters {
  return {
    q: values.q || undefined,
    statuses: values.status === ALL ? undefined : [values.status],
    priorities: values.priority === ALL ? undefined : [values.priority],
    assignedToMe: values.mine === '1',
    overdue: values.overdue === '1',
  };
}

/** The list filters a card sets: Status or Overdue only, the other cleared; search, priority and the view stay (ruling 9). */
export function tileFilter(key: TaskTileKey): Pick<TaskListValues, 'status' | 'overdue'> {
  if (key === 'all') return { status: ALL, overdue: '' };
  if (key === 'overdue') return { status: ALL, overdue: '1' };
  return { status: TILE_STATUS[key], overdue: '' };
}

/** The address query of these values, defaults left out ("" when every value is its default). */
export function searchOf(values: TaskListValues): string {
  const params = new URLSearchParams();
  for (const name of Object.keys(TASK_LIST_DEFAULTS) as (keyof TaskListValues)[]) {
    if (values[name] && values[name] !== TASK_LIST_DEFAULTS[name]) params.set(name, values[name]);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** The address query of a card's drill: the current values with the card's filters. */
export const tileSearch = (values: TaskListValues, key: TaskTileKey): string => searchOf({ ...values, ...tileFilter(key) });

/** Whether any filter or the view is away from its default (the empty list then names the filters, ruling 17). */
export function isFiltered(values: TaskListValues): boolean {
  return (Object.keys(TASK_LIST_DEFAULTS) as (keyof TaskListValues)[]).some((name) => values[name] !== TASK_LIST_DEFAULTS[name]);
}
