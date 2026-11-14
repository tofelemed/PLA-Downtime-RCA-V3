import {
  ActionBaseline,
  BaselineCorrection,
  correctionInForce,
} from './rca-verification';

export interface CorrectionProposal {
  /** corrected metric value over the same exposure (decimal string) */
  value: string;
  reason: string;
  proposedBy: string | null;
  at: Date;
}

export interface CorrectionDecision {
  approve: boolean;
  decidedBy: string | null;
  note: string | null;
  at: Date;
}

/**
 * CA3, owner 14 Nov 2026 ("Keep approved until replaced"): a new proposal waits for a decision as the latest
 * `correction`, while the approved correction in force keeps counting, stored apart as `approvedCorrection`
 * (carried over from the approved `correction` of a row stored before).
 */
export function withProposal(
  baseline: ActionBaseline,
  proposal: CorrectionProposal,
): ActionBaseline {
  return {
    ...baseline,
    approvedCorrection: correctionInForce(baseline),
    correction: {
      value: proposal.value,
      reason: proposal.reason,
      status: 'pending',
      proposedBy: proposal.proposedBy,
      proposedAt: proposal.at.toISOString(),
      decidedBy: null,
      decidedAt: null,
      note: null,
    },
  };
}

/**
 * The decision on the waiting proposal: approving puts it in force in place of the approved one, rejecting it
 * leaves the approved one (or the counted value) in force. Throws when nothing waits for a decision.
 */
export function withDecision(
  baseline: ActionBaseline,
  decision: CorrectionDecision,
): ActionBaseline {
  const waiting = baseline.correction;
  if (waiting?.status !== 'pending') {
    throw new Error('no baseline correction is waiting for a decision');
  }
  const decided: BaselineCorrection = {
    ...waiting,
    status: decision.approve ? 'approved' : 'rejected',
    decidedBy: decision.decidedBy,
    decidedAt: decision.at.toISOString(),
    note: decision.note,
  };
  return {
    ...baseline,
    correction: decided,
    approvedCorrection: decision.approve
      ? decided
      : correctionInForce(baseline),
  };
}
