import type { QueueItemView } from '@/api/v2/types/period-sla';
import { satisfiesAnyRole } from '@/features/auth/server-role-sets';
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

type EscalationFacts = Pick<QueueItemView, 'task' | 'escalationLevel' | 'escalatedTo'>;

/**
 * Whether the To do names the role an escalation reached (UI review 36.2): only for a reader who holds it, as the
 * server's `satisfiesRole` reads roles (a super or organization administrator holds every role). A reader reached by an
 * earlier escalation level does not hold the role named, so the row is still theirs: "Escalated to you".
 */
export function namesEscalationRole(row: EscalationFacts, readerRoles: readonly string[]): boolean {
  return row.task === 'escalated' && row.escalationLevel > 0 && row.escalatedTo !== null && satisfiesAnyRole(readerRoles, [row.escalatedTo]);
}

/**
 * The To do words (ruling 7): the kind of work, or the role an escalation reached when the reader holds it (36.2).
 * A third-rejection escalation names no level, and a role the reader does not hold stays in Due, so both read
 * "Escalated to you".
 */
export function queueTaskText(row: EscalationFacts, readerRoles: readonly string[]): string {
  if (namesEscalationRole(row, readerRoles)) return `Escalated to ${roleLabel(row.escalatedTo)}`;
  return QUEUE_TASK_LABELS[row.task];
}
