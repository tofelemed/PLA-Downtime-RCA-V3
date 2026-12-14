import { useReturnTo } from '@/features/ux-kit/page-layout';

/** The menu section of the task pages (owner 15 Dec: Tasks is a Reliability page). */
export const TASKS_EYEBROW = 'Reliability';

/** Where a task page may return to: the Tasks list, My work and an investigation (page 28 ruling 12). */
export const TASK_RETURN_PREFIXES = ['/tasks', '/my-queue', '/rca'] as const;

export interface TaskReturn {
  /** the opener's address (its filters and tab kept), else `/tasks` */
  to: string;
  /** "Back to tasks" / "Back to My work" / "Back to the investigation" */
  label: string;
  /** where it leads, for "Back to <place>" lines of shared states */
  place: string;
  /** the title line's parent "Tasks": the list as left when the task was opened from it, else `/tasks` */
  parent: { to: string; label: string };
}

const placeOf = (to: string): string => {
  if (to.startsWith('/my-queue')) return 'My work';
  if (to.startsWith('/rca')) return 'the investigation';
  return 'tasks';
};

/**
 * The task page's way back (rulings 12, 13): the `back` address its opener handed when it is an in-app path under the
 * three prefixes (never another site), else the Tasks page. Cancel, Delete, "Save changes" with nothing changed, the
 * read-only link and the not-found state all use it.
 */
export function useTaskReturn(): TaskReturn {
  const to = useReturnTo('/tasks', TASK_RETURN_PREFIXES);
  const place = placeOf(to);
  const parent = { to: to.startsWith('/tasks') ? to : '/tasks', label: 'Tasks' };
  return { to, label: `Back to ${place}`, place, parent };
}
