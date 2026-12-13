import type { QueueItemView } from '@/api/v2/types/period-sla';
import { satisfiesAnyRole } from '@/features/auth/server-role-sets';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { QUEUE_TASK_LABELS } from '@/features/plan-dashboard/model/sla-labels';
import { periodName, roleLabel } from '@/features/ux-kit/labels';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

/** Whether a plant date carries its year: outside the current plant year (`withYearOutside`, page 18 ruling 13). */
export type YearRule = (value: string | null | undefined) => boolean;

/**
 * A period's Review & close page (owner 13 Dec 2026, decision 2: one destination per period): under its plan, or at
 * `/periods/:periodId/review` without one (owner, 8 Dec 2026). Every period row (Month close, My work, Approvals) opens it.
 */
export function periodReviewPath(row: { planId?: string | null; periodId: string }): string {
  return periodPath(row.planId, row.periodId, 'review');
}

/** Where a queue row and its Period link lead: the period's Review & close, whatever its state (owner 13 Dec 2026). */
export function queuePeriodHref(row: Pick<QueueItemView, 'planId' | 'periodId'>): string {
  return periodReviewPath(row);
}

/**
 * "unit200 · 13 Oct · Morning shift" (ruling 8; the shared period name, owner P02 D14): the unit, then the short plant
 * day (the year outside this plant year) and the shift; a whole-day period (no shift) is the day alone.
 */
export function queuePeriodText(row: Pick<QueueItemView, 'unitName' | 'localDate' | 'shiftName'>, dateOpts: CalendarDisplayOptions, withYear: YearRule): string {
  const name = periodName(row, (day) => formatShortDate(day, dateOpts, withYear(day)));
  return `${row.unitName ?? 'Unit'} · ${name}`;
}

/** A submission whose inputs changed after it was submitted: nobody can approve it until a writer recomputes it. */
export const isStaleSubmission = (row: Pick<QueueItemView, 'workflowState'>) => row.workflowState === 'stale';

type StaleFacts = Pick<QueueItemView, 'workflowState' | 'task'>;

/**
 * Whether the reader recomputes this row: the server sent it as a recompute task (a stale submission for a period
 * writer, the submitter included, owner 13 Dec 2026), or it is a stale submission and the reader writes periods.
 */
export function recomputesStale(row: StaleFacts, canWritePeriods: boolean): boolean {
  return row.task === 'recompute' || (isStaleSubmission(row) && canWritePeriods);
}

/**
 * What a stale submission asks of the reader (owner P02 D11): "Recompute" for a period writer (recomputing returns it
 * to draft), else "Waiting for recompute" (nothing to do). Null for any other period. Wording only: the server decides.
 */
export function staleTaskText(row: StaleFacts, canWritePeriods: boolean): string | null {
  if (recomputesStale(row, canWritePeriods)) return 'Recompute';
  return isStaleSubmission(row) ? 'Waiting for recompute' : null;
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
