import type { TaskFilters } from '@/api/v2/queries/administration-tasks';
import type { TaskSummaryView } from '@/api/v2/types/administration';
import { ALL, optionsOf } from '@/features/admin/shared/filter-select';
import { labelOf, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';

/** The Tasks page's URL keys and their defaults (a default is left out of the URL). */
export const TASK_LIST_DEFAULTS = { q: '', status: ALL, priority: ALL, mine: '', overdue: '' } as const;

export type TaskListValues = Record<keyof typeof TASK_LIST_DEFAULTS, string>;

/** A count tile of the Tasks page: one per figure of the summary, All tasks first (page 27 rulings 9, 10). */
export type TaskTileKey = 'all' | Exclude<keyof TaskSummaryView, 'total' | 'asOf'>;

const ALL_STATUSES = 'All statuses';
const ALL_PRIORITIES = 'All priorities';

/** The band's selects and its phone summary read the same words, so the two never drift. */
export const TASK_STATUS_OPTIONS = optionsOf(TASK_STATUS_LABELS, ALL_STATUSES);
export const TASK_PRIORITY_OPTIONS = optionsOf(TASK_PRIORITY_LABELS, ALL_PRIORITIES);

const statusWord = (value: string) => (value === ALL ? ALL_STATUSES : labelOf(TASK_STATUS_LABELS, value));
const priorityWord = (value: string) => (value === ALL ? ALL_PRIORITIES : labelOf(TASK_PRIORITY_LABELS, value));

/** The status each status tile lists; the Overdue tile lists by Overdue only instead. */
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

/** "All statuses · All priorities", then "My tasks", "Overdue only" and the search words when set (ruling 2). */
export function bandSummary(values: TaskListValues): string {
  const words = [statusWord(values.status), priorityWord(values.priority)];
  if (values.mine === '1') words.push('My tasks');
  if (values.overdue === '1') words.push('Overdue only');
  if (values.q) words.push(`"${values.q}"`);
  return words.join(' · ');
}

/** The list filters a tile sets: Status or Overdue only, the other cleared; search, priority and My tasks stay (ruling 9). */
export function tileFilter(key: TaskTileKey): Pick<TaskListValues, 'status' | 'overdue'> {
  if (key === 'all') return { status: ALL, overdue: '' };
  if (key === 'overdue') return { status: ALL, overdue: '1' };
  return { status: TILE_STATUS[key], overdue: '' };
}

/** The address query of a tile's drill: the current values with the tile's filters, defaults left out. */
export function tileSearch(values: TaskListValues, key: TaskTileKey): string {
  const next: TaskListValues = { ...values, ...tileFilter(key) };
  const params = new URLSearchParams();
  for (const name of Object.keys(TASK_LIST_DEFAULTS) as (keyof TaskListValues)[]) {
    if (next[name] && next[name] !== TASK_LIST_DEFAULTS[name]) params.set(name, next[name]);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** The tile whose list the filters show, All tasks when neither is set; none when Status and Overdue only are both set. */
export function activeTile(values: TaskListValues): TaskTileKey | null {
  const overdue = values.overdue === '1';
  if (values.status === ALL) return overdue ? 'overdue' : 'all';
  if (overdue) return null;
  const match = (Object.keys(TILE_STATUS) as (keyof typeof TILE_STATUS)[]).find((key) => TILE_STATUS[key] === values.status);
  return match ?? null;
}

/** Whether any band control is away from its default (the empty list then names the filters, ruling 17). */
export function isFiltered(values: TaskListValues): boolean {
  return (Object.keys(TASK_LIST_DEFAULTS) as (keyof TaskListValues)[]).some((name) => values[name] !== TASK_LIST_DEFAULTS[name]);
}
