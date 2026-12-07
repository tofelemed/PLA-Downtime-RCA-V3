import type { StatusTone } from '../status-tone';

/**
 * Domain value → status tone (UX_AUDIT C-2, §5.8). Labels stay in their label maps; only the tone lives
 * here. An unmapped value is neutral (`toneOf`).
 */

/** Plan, profile, rate and calendar versions (calendars are published, not approved). */
export const VERSION_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  draft: 'neutral',
  submitted: 'info',
  approved: 'success',
  published: 'success',
  superseded: 'neutral',
  retired: 'neutral',
};

/**
 * An uncertainty budget (labels in `BUDGET_STATE_LABELS`, page 38 ruling 6): waiting for approval and approved but not
 * yet in force are info (like a submitted version), in force is success, ended and rejected neutral.
 */
export const BUDGET_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  proposed: 'info',
  in_force: 'success',
  approved_future: 'info',
  ended: 'neutral',
  rejected: 'neutral',
};

/**
 * Period accounting workflow (grid `workflowState`, event `accountingState`): approved is done, in review
 * is in progress, inputs changed after submission is a data-quality warning, draft / not calculated neutral.
 */
export const GRID_WORKFLOW_TONES: Readonly<Record<string, StatusTone>> = {
  none: 'neutral',
  draft: 'neutral',
  in_review: 'info',
  stale: 'warning',
  approved: 'success',
};

/**
 * State of a period's plan-ledger balance (`ResidualState`, labels in `RESIDUAL_LABELS`), the tones of
 * `ResidualStateBadge`: closed balances are success, the blocking ones (shortfall nothing explains, causes
 * claiming more than the shortfall, a loss on overproduction) danger, overproduction and not computable neutral.
 */
export const RESIDUAL_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  balanced: 'success',
  within_tolerance: 'success',
  unaccounted: 'danger',
  over_accounted: 'danger',
  conflict: 'danger',
  overproduction: 'neutral',
  not_computable: 'neutral',
};

/** Accounting revision lifecycle (period header, history). */
export const REVISION_LIFECYCLE_TONES: Readonly<Record<string, StatusTone>> = {
  draft: 'neutral',
  in_review: 'info',
  approved: 'success',
  cancelled: 'neutral',
};

/**
 * Actuals adjustments and lot dispositions (labels in `ADJUSTMENT_STATE_LABELS`, `DISPOSITION_STATE_LABELS`): waiting
 * for an approver is in progress, approved is done, rejected and corrected (superseded) are closed (page 10 ruling 20).
 */
export const ADJUSTMENT_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  proposed: 'info',
  approved: 'success',
  rejected: 'neutral',
  superseded: 'neutral',
};

export const DISPOSITION_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  proposed: 'info',
  approved: 'success',
  rejected: 'neutral',
  superseded: 'neutral',
};

/** Change proposals of an approved period: an open one waits for a decision (never red, page 10 ruling 23). */
export const CHANGE_PROPOSAL_TONES: Readonly<Record<string, StatusTone>> = {
  open: 'info',
  accepted: 'success',
  dismissed: 'neutral',
  superseded: 'neutral',
};

/**
 * Whether a loss value could be priced (`ValuationStatus`, labels in `VALUATION_STATUS_LABELS`): valued is a verdict on
 * received prices (success); partly valued and not valued are warning facts, never a failure (UI review 10.8, X13).
 */
export const VALUATION_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  valued: 'success',
  mixed: 'warning',
  unvalued: 'warning',
};

/** Production day certification (labels in `DAY_STATE_LABELS`, page 10 ruling 21). */
export const DAY_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  open: 'neutral',
  ready: 'info',
  certified: 'success',
};

/**
 * A plant month's close state (labels in `CLOSE_STATE_LABELS`, page 37 ruling 11): open neutral, the two signing
 * steps in progress (info), locked done (success).
 */
export const MONTH_CLOSE_STATE_TONES: Readonly<Record<string, StatusTone>> = {
  open: 'neutral',
  quantities_closed: 'info',
  finance_signed_off: 'info',
  locked: 'success',
};

/**
 * The CA8 bad-actor trigger of an asset (labels in `TRIGGER_LABELS`, page 21 ruling 21.6): a firing and a figure over
 * the limit recommend an investigation (warning, never an alarm red); below the limit and no rule are neutral.
 */
export const BAD_ACTOR_TRIGGER_TONES: Readonly<Record<string, StatusTone>> = {
  fired: 'warning',
  over_threshold: 'warning',
  below: 'neutral',
  off: 'neutral',
};

/**
 * Slice flags a reviewer must look at before approving (page 10 ruling 14): declared identity mismatch, OT loss or
 * actual missing, two loss events, an OT day for the other cadence or an estimated OT actual (P4 4.7), causes claiming
 * more than measured, a candidate changed since its decision. The
 * other flags are information and stay text; residual-state flags are said by the residual badge.
 */
export const SLICE_FLAG_TONES: Readonly<Record<string, StatusTone>> = {
  declared_identity_mismatch: 'warning',
  declared_loss_missing: 'warning',
  declared_actual_missing: 'warning',
  duplicate_declared_loss: 'warning',
  declared_grain_mismatch: 'warning',
  declared_actual_estimated: 'warning',
  claim_exceeds_component: 'warning',
  baseline_changed: 'warning',
};

/**
 * Task and RCA case priority: classification, not state (design system §13 rule 6, R-1 owner D20), so one neutral badge
 * from Low to Critical; the word carries the meaning and red stays for real danger (D17). Severity badges follow the
 * same rule. Pages read this map, never a copy.
 */
export const PRIORITY_TONES: Readonly<Record<string, StatusTone>> = {
  Critical: 'neutral',
  High: 'neutral',
  Medium: 'neutral',
  Low: 'neutral',
};

export const TASK_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  Open: 'neutral',
  'In Progress': 'info',
  Completed: 'success',
  Cancelled: 'neutral',
};

/**
 * RCA case workflow: Closed is done, the working stages are in progress, Draft is not started, and Closure review waits
 * for an independent approver's decision ("Needs review" = warning, design system §4; R-1 owner D20).
 */
export const RCA_CASE_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  Draft: 'neutral',
  'In Progress': 'info',
  Analysis: 'info',
  Published: 'info',
  Monitoring: 'info',
  'Closure Review': 'warning',
  Closed: 'success',
};

/** RCA action statuses (item 5 chips on recommendations): done is success, in progress is info. */
export const RCA_ACTION_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  open: 'neutral',
  in_progress: 'info',
  done: 'success',
  cancelled: 'neutral',
};

/** Recommendation of an investigation: the same tone as an action in the same state (QA L3). */
export const RCA_RECOMMENDATION_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  Open: 'neutral',
  open: 'neutral',
  Planned: 'info',
  'In Progress': 'info',
  in_progress: 'info',
  Completed: 'success',
  done: 'success',
  Cancelled: 'neutral',
  cancelled: 'neutral',
};

/**
 * Effectiveness verdicts (labels in `RCA_VERDICT_LABELS`, page 19 ruling 10): success only for a recorded effective
 * verdict, a fix found not effective is danger, not enough evidence yet is a warning (a decision still pending).
 */
export const RCA_VERDICT_TONES: Readonly<Record<string, StatusTone>> = {
  effective: 'success',
  not_effective: 'danger',
  insufficient_evidence: 'warning',
};

/**
 * An action's verification state (page 19 ruling 10): not planned neutral, window open info, due warning. An evaluated
 * action reads its verdict's tone (`verificationTone` in the RCA model); `evaluated` alone is neutral.
 */
export const RCA_VERIFICATION_TONES: Readonly<Record<string, StatusTone>> = {
  not_planned: 'neutral',
  pending: 'info',
  due: 'warning',
  evaluated: 'neutral',
};

/** An evidence request (labels in `RCA_EVIDENCE_TASK_LABELS`, page 19 ruling 19): pending waits (warning), done is success. */
export const RCA_EVIDENCE_REQUEST_TONES: Readonly<Record<string, StatusTone>> = {
  pending: 'warning',
  completed: 'success',
};

/**
 * CA9 lesson status of a knowledge entry (labels in `RCA_LESSON_STATUS_LABELS`, page 24 ruling 8): success only for a
 * recorded effective verdict; a fix verified not effective is a caution (warning, never an alarm, D17); not verified is
 * neutral. An entry written before lesson statuses existed (null) reads "Not verified".
 */
export const RCA_LESSON_STATUS_TONES: Readonly<Record<string, StatusTone>> = {
  verified_practice: 'success',
  caution: 'warning',
  unverified: 'neutral',
};

/** Publication of a knowledge entry (page 24 ruling 10): published is info, as a published case; never green. */
export const KNOWLEDGE_PUBLISH_TONES: Readonly<Record<string, StatusTone>> = {
  published: 'info',
  unpublished: 'neutral',
};

/** Integration console health (`ok / busy / idle / warning / error`, model/job-states). */
export const INTEGRATION_TONES: Readonly<Record<string, StatusTone>> = {
  ok: 'success',
  busy: 'info',
  idle: 'neutral',
  warning: 'warning',
  error: 'danger',
};
