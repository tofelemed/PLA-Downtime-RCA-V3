import type { QueueItemView } from '@/api/v2/types/period-sla';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { QUEUE_TASK_LABELS } from '@/features/plan-dashboard/model/sla-labels';
import { roleLabel } from '@/features/ux-kit/labels';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

/** Whether a plant date carries its year: outside the current plant year (`withYearOutside`, page 18 ruling 13). */
export type YearRule = (value: string | null | undefined) => boolean;

/** Submitted periods: the reviewer's decision, the coding gate and the deadlines are on Review & close. */
const SUBMITTED: ReadonlySet<string> = new Set(['in_review', 'stale']);

/**
 * Where a queue row and its Period link lead (page 36 Ask 2, ruling 9): a submitted period opens Review & close, a period
 * still to prepare opens Reconciliation; null without its plan (the row then says why).
 */
export function queuePeriodHref(row: Pick<QueueItemView, 'planId' | 'periodId' | 'workflowState'>): string | null {
  if (!row.planId) return null;
  return SUBMITTED.has(row.workflowState) ? periodPath(row.planId, row.periodId, 'review') : periodPath(row.planId, row.periodId);
}

/** "unit200 · 13 Oct · Morning" (ruling 8): the short plant day, the year outside this plant year, the shift when named. */
export function queuePeriodText(row: Pick<QueueItemView, 'unitName' | 'localDate' | 'shiftName'>, dateOpts: CalendarDisplayOptions, withYear: YearRule): string {
  const day = formatShortDate(row.localDate, dateOpts, withYear(row.localDate));
  return [row.unitName ?? 'Unit', day, row.shiftName].filter(Boolean).join(' · ');
}

/**
 * The To do words (ruling 7): the kind of work, or the role an escalation reached. A third-rejection escalation names
 * no level, so it reads "Escalated to you".
 */
export function queueTaskText(row: Pick<QueueItemView, 'task' | 'escalationLevel' | 'escalatedTo'>): string {
  if (row.task === 'escalated' && row.escalationLevel > 0 && row.escalatedTo) return `Escalated to ${roleLabel(row.escalatedTo)}`;
  return QUEUE_TASK_LABELS[row.task];
}
