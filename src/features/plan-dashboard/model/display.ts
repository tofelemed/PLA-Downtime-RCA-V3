import type { CurrencyValueView, GridWorkflowState, ResidualState } from '@/api/v2/types/period-overview';
import type { CandidateState, ReconciliationView, RevisionLifecycle } from '@/api/v2/types/reconciliation';
import { type DigitSystem, localizeNumber } from '@/lib/dates';
import { formatCurrencyAmount } from '@/features/ux-kit/format/money-format';
import { GLOSSARY, GRID_WORKFLOW_LABELS, humanize, labelOf, systemActorText } from '@/features/ux-kit/labels';
import { roundDecimal } from '@/features/ux-kit/format/decimal';

/** Labels and display rules of the Plan Dashboard (plan 3.5); no figure is derived here. */
/** The shared period workflow wording (`ux-kit/labels`, owner finding 2). */
export const WORKFLOW_LABELS: Readonly<Record<GridWorkflowState, string>> = GRID_WORKFLOW_LABELS;

export const RESIDUAL_LABELS: Record<ResidualState, string> = {
  not_computable: 'Not computable',
  balanced: 'Balanced',
  within_tolerance: 'Within tolerance',
  unaccounted: 'Unaccounted',
  over_accounted: 'Over-accounted',
  overproduction: 'Overproduction',
  conflict: 'Conflict (loss on overproduction)',
};

/** Server flags of a slice or ledger (residual states, overrides that changed underneath). */
export const FLAG_LABELS: Readonly<Record<string, string>> = {
  unaccounted: 'Unaccounted',
  over_accounted: 'Over-accounted',
  overproduction: 'Overproduction',
  conflict: 'Loss on overproduction',
  within_tolerance: 'Within tolerance',
  balanced: 'Balanced',
  baseline_changed: 'Changed since the decision',
  not_computable: 'Not computable',
  no_target: 'No target',
  no_actuals: 'No actuals',
  claim_exceeds_component: 'Causes claim more than measured loss',
  planned_rate_scaled: 'Priced at the planned rate (target ÷ eligible time)',
  unexplained: 'Unaccounted (no event or measurement supports it)',
  transition_overrun: 'Transition ran past its approved standard',
  no_transition_standard: 'No approved transition standard for this grade change',
  trip_recovery: 'Ramp-up / start-up after a trip (charged to the trip)',
  'quality_class:transition_off_grade': 'Transition off-grade',
  declared_loss_missing: 'OT has not sent this day’s production loss',
  declared_identity_mismatch: 'Planned − actual ≠ shortfall (review)',
  uom_missing: 'Unit of measure missing — figures not used',
  transition_uom_mismatch: 'Off-grade unit differs from the standard — time share used',
  reason_not_plant_code: "Reason code is not one of this plant's codes",
  oee_component_ignored: "Stop's OEE component not used here — booked as availability",
  'exclusion:idle_stop': 'Idle — no demand',
  derate_capped: 'Overlapping slowdowns capped at 100 %',
  buffer_refill_unknown: 'Buffer refill rate not set: each upstream stop gets the full buffer cover',
  running_product_differs_from_plan: 'Running product differs from the plan',
  ambiguous_operating_mode: 'Several operating modes and no plan: approve a plan to choose the mode',
  planned_overrun: 'Planned stop ran past its planned end — overrun is unplanned',
  declared_actual_missing: 'OT actual missing — measured good used',
  capacity_not_applicable: 'Capacity figures not available (declared basis)',
  duplicate_declared_loss: 'Two production loss events cover this period',
  declared_single_slice: 'Several product slices — the declared figure is booked to the first',
  declared_grain_mismatch: 'OT declared this day for the other cadence (day or shift)',
  declared_date_window_mismatch: 'OT window differs from the accounting period',
  declared_actual_estimated: 'Actual estimated (weigher fault or substituted value)',
  transition_allowance_planned: 'Grade transition within standard is planned time (in the plan target)',
};

/** F09 (7.7c): parameterised flags, named by their prefix (`stream_time_without_run:<streamId>:<seconds>`). */
const PREFIX_FLAG_LABELS: ReadonlyArray<readonly [prefix: string, label: string]> = [
  ['stream_time_without_run:', 'A stream had no recorded run for part of the period; that capacity is not counted'],
];

/** Label of a slice or line flag: the whole flag, else its prefix (parameterised flags), else humanized. */
export function flagLabel(flag: string): string {
  const prefixed = PREFIX_FLAG_LABELS.find(([prefix]) => flag.startsWith(prefix));
  return prefixed ? prefixed[1] : labelOf(FLAG_LABELS, flag);
}

/** Residual states that block submission (ACC10); their badges are danger (`RESIDUAL_STATE_TONES`). */
export const BLOCKING_RESIDUALS: ReadonlySet<ResidualState> = new Set(['unaccounted', 'over_accounted', 'conflict']);

export const CANDIDATE_STATE_LABELS: Record<CandidateState, string> = {
  proposed: 'Proposed',
  accepted: 'Accepted',
  adjusted: 'Adjusted',
  replaced: 'Replaced',
  rejected: 'Rejected',
};

/**
 * The candidate's state as the period shows it. The server keeps the decision state ("proposed" = no decision), which
 * the approved content hashes; once the revision is approved, an undecided candidate was settled at its calculated
 * quantity, so it reads "Approved as calculated" (a read-time rule, so revisions approved before it read the same).
 */
export function candidateStateLabel(state: CandidateState, lifecycle: RevisionLifecycle | undefined): string {
  return state === 'proposed' && lifecycle === 'approved' ? 'Approved as calculated' : CANDIDATE_STATE_LABELS[state];
}

export const KIND_LABELS: Record<string, string> = {
  availability: 'Availability',
  performance: 'Performance',
  quality: 'Quality',
  bridge: 'Bridge',
  gain: 'Gain',
  unaccounted_classified: 'Unaccounted',
  tolerance_adjustment: 'Tolerance adjustment',
  transition_allowance: 'Grade transition (within standard)',
  transition_excess: 'Grade transition overrun',
  // P5 review C1: an idle stop's plan line is a reconciliation candidate
  schedule_exclusion: 'Idle — no demand',
  reversal: 'Reversal of an earlier entry',
};

/** Data quality of a period's actuals (server tokens). */
export const QUALITY_LABELS: Readonly<Record<string, string>> = {
  measured: 'Measured',
  estimated: 'Estimated',
  excluded: 'Excluded',
  missing: 'Missing',
  partial: 'Partly measured',
  complete: 'Complete',
  incomplete: 'Incomplete',
  provisional: 'Provisional',
};

/** `1,235 USD` from a decimal string, rounded to whole dollars for display only; null amounts say why (never 0). */
export function formatMoney(value: CurrencyValueView, digits?: DigitSystem): string {
  if (value.amount === null) {
    const reason = value.reasons.includes('policy_unapproved') ? 'policy not approved' : 'not valued';
    return `— ${value.currency} (${reason})`;
  }
  return formatCurrencyAmount(value.amount, value.currency, digits);
}

const VALUATION_REASON_LABELS: Record<string, string> = {
  policy_unapproved: 'Valuation policy not approved by finance',
  currency_not_usd: 'Priced in a currency other than USD',
  rate_missing: 'No approved valuation rate',
  uom_mismatch: 'Rate unit differs from the loss unit',
  demand_status_missing: 'No approved demand status for the product (lost sale unknown)',
  disposition_missing: 'Quality loss has no disposition (scrap, downgrade, rework)',
  variable_cost_missing: 'No approved variable cost for scrap or rework yield loss',
  downgrade_price_difference_missing: 'No approved downgrade price difference',
  rework_cost_missing: 'No approved rework cost',
  planned_rate_missing: 'No approved planning rate to turn recorded rework time into displaced output',
  hours_unverified: 'Manual downtime without evidenced event hours',
  reversed_line_unvalued: 'The reversed line has no approved value (a reversal is never re-priced)',
  reversed_line_currency_missing: 'The reversed line was not valued in this currency at its approval',
};

export function valuationReasonLabel(reason: string): string {
  return VALUATION_REASON_LABELS[reason] ?? humanize(reason);
}

export interface ActionGate {
  allowed: boolean;
  reason: string | null;
  code: string | null;
}

/** Approve / reject offered only for a submitted revision; the submitter is told why not (D06, T36). */
export function reviewGate(view: ReconciliationView, userId: string | null, isSuperAdmin = false): ActionGate {
  const revision = view.revision;
  if (revision.lifecycle !== 'in_review') return { allowed: false, reason: 'Only a submitted revision can be reviewed.', code: null };
  if (!isSuperAdmin && userId && revision.submittedBy === userId) {
    return { allowed: false, reason: 'You submitted this revision: another manager approver must review it (separation of duties).', code: 'SEPARATION_OF_DUTIES' };
  }
  if (revision.isStale) {
    return { allowed: false, reason: 'Inputs changed after submission: recompute and resubmit.', code: 'STALE_SUBMISSION' };
  }
  return { allowed: true, reason: null, code: null };
}

/** Approve also needs independence from the content: not an author of any reviewed line (D06, RC-01). */
export function approveGate(view: ReconciliationView, userId: string | null, isSuperAdmin = false): ActionGate {
  const review = reviewGate(view, userId, isSuperAdmin);
  if (!review.allowed || !userId) return review;
  if (!isSuperAdmin && view.revision.openedBy === userId) {
    return { allowed: false, reason: 'You reopened this revision: another manager approver must approve it (separation of duties).', code: 'SEPARATION_OF_DUTIES' };
  }
  if (!isSuperAdmin && view.lines.some((line) => line.authorId === userId)) {
    return { allowed: false, reason: 'You wrote lines in this revision: another manager approver must approve it (separation of duties).', code: 'SEPARATION_OF_DUTIES' };
  }
  return bridgeGate(view, userId, isSuperAdmin) ?? review;
}

/** SME R8: a bridge above the unit limit waits for its second reviewer, who never approves it as well. */
function bridgeGate(view: ReconciliationView, userId: string, isSuperAdmin: boolean): ActionGate | null {
  const bridge = view.bridgeReview;
  if (!bridge?.required) return null;
  if (!bridge.review) return { allowed: false, reason: 'A bridge is above the unit limit: a second independent reviewer reviews it before approval.', code: 'BRIDGE_REVIEW_REQUIRED' };
  if (!isSuperAdmin && bridge.review.by === userId) return { allowed: false, reason: 'You reviewed the bridges: someone else approves the period (separation of duties).', code: 'SEPARATION_OF_DUTIES' };
  return null;
}

/** Who did it: "You" (UI review 10.16), the user’s name (`nameOf` from the user directory) or the service, never an id. */
export function actorLabel(actorId: string | null, userId: string | null, nameOf: (id: string) => string, service?: string | null): string {
  if (!actorId) return systemActorText(service);
  if (actorId === userId) return 'You';
  return nameOf(actorId);
}

/**
 * `"0.875"` → `"87.5 %"`: a ratio shown as a percentage by moving the decimal point (no float maths), one
 * decimal rounded half away from zero like the server's gate messages (one decimal, Decimal rounding), so
 * `"0.6667"` reads 66.7 % on every screen; a trailing `.0` is dropped (`"1"` → `"100 %"`).
 */
export function formatRatioPercent(ratio: string | null, digitSystem?: DigitSystem): string {
  if (ratio === null) return '—';
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(ratio.trim());
  if (!match) return ratio;
  const [, sign, whole, fraction = ''] = match;
  const shifted = `${whole}${fraction.padEnd(2, '0')}`;
  const cut = whole.length + 2;
  const percent = `${sign}${shifted.slice(0, cut) || '0'}.${shifted.slice(cut) || '0'}`;
  const rounded = roundDecimal(percent, 1);
  if (rounded === null) return ratio;
  return localizeNumber(`${rounded.replace(/\.0$/, '')} %`, digitSystem);
}

/**
 * Names of server waterfall bars whose server label differs: the accounting statement's row names and the KPI cards'
 * words (pla-sme §4, M1, M6; UI review 1.6; owner 13 Dec 2026 "fix labels"), so a bar, its table row and its card read alike.
 */
const WATERFALL_BAR_NAMES: Readonly<Record<string, string>> = {
  capacity: 'Sustained capacity',
  actual: 'Actual good production',
  unaccounted: `${GLOSSARY.residual} loss`,
  residual: `${GLOSSARY.residual} loss`,
  availability: 'Equipment downtime loss',
  performance: 'Reduced throughput loss',
  transition_allowance: 'Transition loss — within standard',
  transition_excess: 'Transition loss — over standard',
  unaccounted_classified: 'Classified as unaccounted',
  gain: 'Recovery',
};

export function waterfallBarLabel(bar: { key: string; label: string }): string {
  return WATERFALL_BAR_NAMES[bar.key] ?? bar.label;
}
