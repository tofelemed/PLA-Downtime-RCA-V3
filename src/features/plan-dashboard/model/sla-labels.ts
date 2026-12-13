import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import type { DataHoldKind, PeriodSlaView, QueueTask, SlaStage } from '@/api/v2/types/period-sla';

/** Plain words for the SLA stage of a period (SME R3). */
export const SLA_STAGE_LABELS: Record<SlaStage, string> = {
  not_due: 'Production day not ended',
  preparation: 'To submit',
  review: 'To approve',
  waiting_for_data: 'Waiting for data',
  done: 'Approved',
};

/**
 * The stage a row's Workflow badge already says (UI review 9.2): a Draft is to submit, In review and In review (inputs
 * changed) are to approve, Approved is done. "Not calculated" says no stage, so "To submit" stays beside it.
 */
const STAGE_SAID_BY_WORKFLOW: Readonly<Partial<Record<GridWorkflowState, SlaStage>>> = {
  draft: 'preparation',
  in_review: 'review',
  stale: 'review',
  approved: 'done',
};

/**
 * The Due cell's stage word, or null when another element says it: the Workflow badge (9.2, ruling 14), the
 * "Waiting for data" badge while on hold, or nothing to do once done.
 */
export function dueStageWord(sla: Pick<PeriodSlaView, 'stage' | 'onHold'>, workflow: GridWorkflowState): string | null {
  if (sla.stage === 'done' || sla.onHold || STAGE_SAID_BY_WORKFLOW[workflow] === sla.stage) return null;
  return SLA_STAGE_LABELS[sla.stage];
}

/** What a period waits for. */
export const HOLD_KIND_LABELS: Record<DataHoldKind, string> = {
  lab: 'Lab result',
  source: 'Source system',
  other: 'Other data',
};

/** What "My queue" asks of the user. */
export const QUEUE_TASK_LABELS: Record<QueueTask, string> = {
  prepare: 'Prepare and submit',
  review: 'Review and approve',
  recompute: 'Recompute',
  escalated: 'Escalated to you',
};
