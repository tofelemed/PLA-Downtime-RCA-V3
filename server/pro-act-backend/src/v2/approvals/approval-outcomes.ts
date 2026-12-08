import { caseParticipantSql } from '../../rca-case/case-transition-rules';
import {
  CASE_REOPENED,
  CLOSURE_APPROVED,
  CLOSURE_RETURNED,
  latestClosureStep,
} from './rca-closure-history';
import { policyOutcomes } from './policy-approval-workflows';
import { UNIT_CADENCE_OUTCOME } from '../cadence/unit-cadence-approval';

/**
 * The decision words of a record that is no longer pending (page 42 Ask 42.1, owner D22). The approval page reads
 * them in its own words; a record decided in another way than these is not answered (404, "No longer pending").
 */
export const APPROVAL_DECISIONS = [
  'approved',
  'rejected',
  'returned',
  'retired',
  'activated',
  'posted',
  'accepted',
  'dismissed',
  'closed',
  'reviewed',
  'signed_off',
  'locked',
  'merged',
  'kept_both',
  'undone',
  'expired',
  'withdrawn',
  // UI review 42.5: an RCA closure or a month step undone by a reopen
  'reopened',
] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

/**
 * How one workflow records its decision, as SQL on the inbox query's alias `r` and the definition's joins (the same
 * scope as the pending read): which records are decided, the decision word, who decided, when, the reason they gave
 * and whether it was a self-decision (a SuperAdmin deciding its own request, owner 2026-10-16). A camel-case property
 * before a cast is written in parentheses (`(r.approvalState)::text`), so the query builder still maps it to its column.
 */
export interface ApprovalOutcomeSql {
  decided: string;
  decision: string;
  by: string;
  at: string;
  /** default: no reason recorded */
  reason?: string;
  /** default: false */
  selfDecided?: string;
}

/** Versioned master data: approved, else retired (a retired version is never written again, so its last writer retired it). */
const VERSION: ApprovalOutcomeSql = {
  decided: "r.state::text IN ('approved', 'retired')",
  decision:
    "CASE WHEN r.approvedAt IS NOT NULL THEN 'approved' ELSE 'retired' END",
  by: 'CASE WHEN r.approvedAt IS NOT NULL THEN r.approvedBy ELSE r.updatedBy END',
  at: 'CASE WHEN r.approvedAt IS NOT NULL THEN r.approvedAt ELSE r.updatedAt END',
  selfDecided: 'r.approvedAt IS NOT NULL AND r.approvedBy = r.createdBy',
};

/** Policies decided by approve or reject (source priority, loss accounting); a valuation policy is only approved. */
const POLICY: ApprovalOutcomeSql = {
  decided: '(r.approvedAt IS NOT NULL OR r.rejectedAt IS NOT NULL)',
  decision:
    "CASE WHEN r.approvedAt IS NOT NULL THEN 'approved' ELSE 'rejected' END",
  by: 'coalesce(r.approvedBy, r.rejectedBy)',
  at: 'coalesce(r.approvedAt, r.rejectedAt)',
  reason: 'r.rejectionReason',
  selfDecided: 'coalesce(r.approvedBy, r.rejectedBy) = r.createdBy',
};

/** Adjustments, dispositions and budgets: the decider's columns and the SuperAdmin override flag. */
const PROPOSAL: ApprovalOutcomeSql = {
  decided: "r.state::text IN ('approved', 'rejected', 'superseded')",
  decision:
    "CASE WHEN r.state::text = 'rejected' THEN 'rejected' ELSE 'approved' END",
  by: 'r.decidedBy',
  at: 'r.decidedAt',
  reason: 'r.decisionReason',
  selfDecided: 'r.superAdminOverride',
};

/** The submitter of a revision's last submission (cleared on the revision itself when it is rejected). */
const LAST_SUBMITTER =
  "(SELECT aa.actor_id FROM approval_actions aa WHERE aa.tenant_id = r.tenantId AND aa.revision_id = r.id AND aa.action = 'submit' ORDER BY aa.created_at DESC LIMIT 1)";
const POSTING = (column: string) =>
  `(SELECT posting.${column} FROM restatement_postings posting WHERE posting.tenant_id = r.tenantId AND posting.revision_id = r.id LIMIT 1)`;
const CORRECTION_PROPOSER =
  "(SELECT (cp.detail->'manual'->>'proposedBy')::uuid FROM period_change_proposals cp WHERE cp.tenant_id = r.tenantId AND cp.created_revision_id = r.id ORDER BY cp.created_at LIMIT 1)";
const ACTIVE_VERSION = (column: string) =>
  `(SELECT rv.${column} FROM rule_versions rv WHERE rv.tenant_id = r.tenantId AND rv.rule_id = r.id AND rv.version = r.activeVersion)`;

/**
 * A plan version returned to its author (UI review 42.5): still the plan's open draft, with a return the plan recorded
 * after this version was opened. Read from the return itself (reason and time), not from the header's label, which a
 * legacy save may turn back to "Draft" while the return stands; resubmitting clears the reason.
 */
const PLAN_RETURNED =
  "(r.approvalState)::text = 'draft' AND h.currentVersion = r.version AND h.rejectionReason IS NOT NULL AND h.reviewedAt >= r.createdAt";

/** An RCA closure's decision (UI review 42.5): approved (the case's columns), else returned or reopened (its history). */
const CLOSED = 'r.closureApprovedAt IS NOT NULL';
const lastClosureDecision = (column: Parameters<typeof latestClosureStep>[0]) =>
  latestClosureStep(column, [
    CLOSURE_APPROVED,
    CLOSURE_RETURNED,
    CASE_REOPENED,
  ]);
const CLOSURE_DECIDER = `CASE WHEN ${CLOSED} THEN r.closureApprovedBy ELSE ${lastClosureDecision('actor_id')} END`;
const RCA_CLOSURE: ApprovalOutcomeSql = {
  decided: `(${CLOSED} OR ${lastClosureDecision('action')} IN ('${CLOSURE_RETURNED}', '${CASE_REOPENED}'))`,
  decision: `CASE WHEN ${CLOSED} THEN 'closed' WHEN ${lastClosureDecision('action')} = '${CLOSURE_RETURNED}' THEN 'returned' ELSE 'reopened' END`,
  by: CLOSURE_DECIDER,
  at: `CASE WHEN ${CLOSED} THEN r.closureApprovedAt ELSE ${lastClosureDecision('at')} END`,
  reason: `CASE WHEN ${CLOSED} THEN NULL ELSE ${lastClosureDecision('reason')} END`,
  // the shared participant rule (CA1), team members included: a SuperAdmin who took part decided its own closure
  selfDecided: caseParticipantSql('r', `(${CLOSURE_DECIDER})`),
};

/** The month's latest step (`month_close_actions`, append-only): a reopen clears every sign-off of the month. */
const LAST_MONTH_STEP = (column: string) =>
  `(SELECT mca.${column} FROM month_close_actions mca WHERE mca.tenant_id = r.tenantId AND mca.month_close_id = r.id ORDER BY mca.created_at DESC, mca.id DESC LIMIT 1)`;
const MONTH_REOPENED = `${LAST_MONTH_STEP('action')} = 'reopen'`;

/**
 * The step was signed in the close the reopen undid (owner D35): its own sign-off is the month's latest step since the
 * last quantity close. A reopen ends a close cycle and a new cycle starts with a quantity close, so a step still pending
 * at the reopen has no sign-off after it.
 */
export const monthStepSignedSql = (action: string): string =>
  `(SELECT mca.action FROM month_close_actions mca WHERE mca.tenant_id = r.tenantId AND mca.month_close_id = r.id AND mca.action IN ('close_quantities', '${action}') ORDER BY mca.created_at DESC, mca.id DESC LIMIT 1) = '${action}'`;

/**
 * A month step signed off (`by` / `at`), else undone by the month's reopen (UI review 42.5): who reopened it, when and
 * the reason they gave. "Reopened" only when the reopen undid the step's own sign-off (owner D35); a step still
 * pending when the month was reopened is not decided (the approval page reads "No longer pending").
 */
function monthStep(step: {
  by: string;
  at: string;
  word: ApprovalDecision;
  selfDecided: string;
  /** the step's own month close action (`review_materiality`, `sign_off_finance`) */
  action: string;
}): ApprovalOutcomeSql {
  const reopened = `(${MONTH_REOPENED} AND ${monthStepSignedSql(step.action)})`;
  const signed = `${step.by} IS NOT NULL`;
  return {
    decided: `(${signed} OR ${reopened})`,
    decision: `CASE WHEN ${signed} THEN '${step.word}' ELSE 'reopened' END`,
    by: `coalesce(${step.by}, ${LAST_MONTH_STEP('actor_id')})`,
    at: `CASE WHEN ${signed} THEN ${step.at} ELSE ${LAST_MONTH_STEP('created_at')} END`,
    reason: `CASE WHEN ${signed} THEN NULL ELSE ${LAST_MONTH_STEP('reason')} END`,
    selfDecided: step.selfDecided,
  };
}

const WORKFLOW_OUTCOMES: Readonly<Record<string, ApprovalOutcomeSql>> = {
  plan: {
    decided: `((r.approvalState)::text IN ('approved', 'superseded') OR (${PLAN_RETURNED}))`,
    decision:
      "CASE WHEN (r.approvalState)::text = 'draft' THEN 'returned' ELSE 'approved' END",
    by: "CASE WHEN (r.approvalState)::text = 'draft' THEN (h.reviewedBy)::text ELSE (r.approvedBy)::text END",
    at: "CASE WHEN (r.approvalState)::text = 'draft' THEN h.reviewedAt ELSE r.approvedAt END",
    reason:
      "CASE WHEN (r.approvalState)::text = 'draft' THEN h.rejectionReason ELSE r.approvalReason END",
    selfDecided:
      "(r.approvalState)::text <> 'draft' AND r.approvedBy = r.createdBy",
  },
  'valuation-policy': POLICY,
  'source-authority': POLICY,
  'loss-accounting': POLICY,
  ...policyOutcomes(POLICY),
  'unit-cadence': UNIT_CADENCE_OUTCOME,
  // page 57 Ask 57.1 (a): a retired draft keeps its reason (UI review 42.5)
  'source-status': {
    ...VERSION,
    reason: 'CASE WHEN r.approvedAt IS NULL THEN r.retirementReason END',
  },
  adjustment: PROPOSAL,
  disposition: PROPOSAL,
  'uncertainty-budget': PROPOSAL,
  rule: {
    decided:
      '(r.retiredAt IS NOT NULL OR (r.draftDefinition IS NULL AND r.activeVersion IS NOT NULL))',
    decision:
      "CASE WHEN r.retiredAt IS NOT NULL THEN 'retired' ELSE 'activated' END",
    by: `CASE WHEN r.retiredAt IS NOT NULL THEN r.updatedBy ELSE ${ACTIVE_VERSION('approved_by')} END`,
    at: `CASE WHEN r.retiredAt IS NOT NULL THEN r.retiredAt ELSE ${ACTIVE_VERSION('created_at')} END`,
    reason: `CASE WHEN r.retiredAt IS NOT NULL THEN r.retireReason ELSE ${ACTIVE_VERSION('reason')} END`,
    selfDecided: `r.retiredAt IS NULL AND ${ACTIVE_VERSION('approved_by')} = ${ACTIVE_VERSION('authored_by')}`,
  },
  'period-review': {
    decided:
      "(r.lifecycle::text IN ('approved', 'cancelled') OR (r.lifecycle::text = 'draft' AND r.rejectedAt IS NOT NULL))",
    decision:
      "CASE r.lifecycle::text WHEN 'approved' THEN 'approved' WHEN 'cancelled' THEN 'withdrawn' ELSE 'rejected' END",
    by: "CASE r.lifecycle::text WHEN 'approved' THEN r.approvedBy WHEN 'cancelled' THEN r.cancelledBy ELSE r.rejectedBy END",
    at: "CASE r.lifecycle::text WHEN 'approved' THEN r.approvedAt WHEN 'cancelled' THEN r.cancelledAt ELSE r.rejectedAt END",
    reason:
      "CASE r.lifecycle::text WHEN 'approved' THEN r.comment WHEN 'draft' THEN r.rejectReason ELSE NULL END",
    selfDecided: `CASE r.lifecycle::text WHEN 'approved' THEN r.approvedBy = coalesce(r.submittedBy, ${LAST_SUBMITTER}) WHEN 'draft' THEN r.rejectedBy = ${LAST_SUBMITTER} ELSE false END`,
  },
  'finance-posting': {
    decided: `r.lifecycle::text = 'approved' AND r.supersedesId IS NOT NULL AND ${POSTING('id')} IS NOT NULL`,
    decision: "'posted'",
    by: POSTING('decided_by'),
    at: POSTING('decided_at'),
    reason: POSTING('note'),
    selfDecided: `${POSTING('decided_by')} = ${CORRECTION_PROPOSER}`,
  },
  'change-proposal': {
    decided: "r.state::text IN ('accepted', 'dismissed')",
    decision: 'r.state::text',
    by: 'r.resolvedBy',
    at: 'r.resolvedAt',
    reason: 'r.resolutionReason',
    selfDecided: "r.resolvedBy = (r.detail->'manual'->>'proposedBy')::uuid",
  },
  'rca-closure': RCA_CLOSURE,
  'month-materiality': monthStep({
    by: 'r.materialityReviewedBy',
    at: 'r.materialityReviewedAt',
    word: 'reviewed',
    selfDecided: 'r.materialityReviewedBy = r.quantitiesClosedBy',
    action: 'review_materiality',
  }),
  'month-finance': monthStep({
    by: 'r.financeSignedOffBy',
    at: 'r.financeSignedOffAt',
    word: 'signed_off',
    selfDecided:
      'r.financeSignedOffBy IN (r.quantitiesClosedBy, r.materialityReviewedBy)',
    action: 'sign_off_finance',
  }),
  'month-lock': {
    decided: 'r.lockedBy IS NOT NULL',
    decision: "'locked'",
    by: 'r.lockedBy',
    at: 'r.lockedAt',
  },
  'stop-merge': {
    decided: "r.state::text IN ('merged', 'rejected', 'undone', 'expired')",
    decision:
      "CASE r.state::text WHEN 'rejected' THEN 'kept_both' ELSE r.state::text END",
    by: 'r.decidedBy',
    at: 'r.decidedAt',
    reason: 'r.decisionReason',
  },
  // owner D24, page 53 Ask 53.2: approved (rows stored) or returned with a reason
  'rate-import': {
    decided:
      "r.state::text IN ('completed', 'returned') AND r.decidedBy IS NOT NULL",
    decision:
      "CASE WHEN r.state::text = 'returned' THEN 'returned' ELSE 'approved' END",
    by: 'r.decidedBy',
    at: 'r.decidedAt',
    reason: 'r.returnReason',
    selfDecided: 'r.decidedBy = r.importedBy',
  },
};

const VERSION_KINDS = [
  'profile',
  'rate',
  'valuation-rate',
  'transition-standard',
  'unit-stream',
  'flow-route',
  'unit-impact-rule',
  'unit-plant-total',
  'demand-status',
];

/** The decided-record SQL of every inbox workflow (26), keyed by kind. */
export const APPROVAL_OUTCOMES: Readonly<Record<string, ApprovalOutcomeSql>> = {
  ...Object.fromEntries(VERSION_KINDS.map((kind) => [kind, VERSION])),
  ...WORKFLOW_OUTCOMES,
};
