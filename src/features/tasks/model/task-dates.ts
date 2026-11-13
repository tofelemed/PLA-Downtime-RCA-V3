import { useMemo } from 'react';
import { useRcaFormat } from '@/features/rca/use-rca-format';

/** Plant-clock text of a task (owner date rule): its due day and its instants in the short form. */
export interface TaskDates {
  /** the due instant (end of the plant day) as its plant day: "12 Nov", the year only outside the current plant year */
  dueText: (iso: string | null | undefined) => string;
  /** an instant on the plant clock: "7 Nov 09:12", the year only outside the current plant year */
  atText: (iso: string | null | undefined) => string;
}

/**
 * The short plant forms of the task pages (page 27 ruling 14, page 28 ruling 4): the RCA lists' short forms, so a task
 * and the investigation it carries read their days alike (plant zone, calendar and digits).
 */
export function useTaskDates(): TaskDates {
  const { shortDay, shortDateTime } = useRcaFormat();
  return useMemo(() => ({ dueText: shortDay, atText: shortDateTime }), [shortDay, shortDateTime]);
}
