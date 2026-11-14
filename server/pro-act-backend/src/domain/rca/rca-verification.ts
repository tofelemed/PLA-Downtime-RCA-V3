import { Dec, formatDec, toDec } from '../actuals/decimal';
import { EffectivenessCriteria, ExposureWindow } from './effectiveness';
import { RepeatMatch } from './rca-policy';

export const BASELINE_METRICS = ['recurrences', 'downtime_seconds'] as const;
export type BaselineMetric = (typeof BASELINE_METRICS)[number];

/** CA3 correction of a computed baseline: proposed with a reason, decided by someone else. */
export interface BaselineCorrection {
  /** corrected metric value over the same exposure (decimal string) */
  value: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  proposedBy: string | null;
  proposedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  note: string | null;
}

/**
 * The baseline of an action: a metric over a window of days. Since CA3 it is computed by the server from
 * history (same assets and failure mode, run-time exposure), frozen with its query version, criteria and
 * window; a person can only propose a correction that another person approves. `declared` rows were typed
 * before CA3 and are kept as they were.
 */
export interface ActionBaseline {
  metric: BaselineMetric;
  windowDays: number;
  /** decimal string: the counted metric over the window */
  value: string;
  /** true when a person declared the value (before CA3), false when the server counted it */
  declared: boolean;
  /** CA3: the frozen history window with its run-time exposure (absent on rows before CA3) */
  window?: ExposureWindow;
  match?: RepeatMatch;
  modeKeys?: string[];
  queryVersion?: string;
  computedAt?: string;
  /** CA2: acceptance criteria frozen when the verification was planned */
  criteria?: EffectivenessCriteria;
  /** the latest proposal and its decision: waiting, approved or rejected */
  correction?: BaselineCorrection | null;
  /**
   * Owner, 14 Nov 2026: the approved correction in force, kept apart while a newer proposal waits or after a
   * newer one is rejected; only approving a newer one replaces it. Absent on rows stored before (their approved
   * `correction` is the one in force).
   */
  approvedCorrection?: BaselineCorrection | null;
}

/**
 * The approved correction in force, else null: the one kept apart, else (rows stored before 14 Nov 2026) an
 * approved latest proposal. A pending or rejected proposal never counts.
 */
export function correctionInForce(
  baseline: ActionBaseline,
): BaselineCorrection | null {
  if (baseline.approvedCorrection?.status === 'approved') {
    return baseline.approvedCorrection;
  }
  return baseline.correction?.status === 'approved'
    ? baseline.correction
    : null;
}

/** The value of the approved correction in force, else null. */
export function approvedCorrection(baseline: ActionBaseline): string | null {
  return correctionInForce(baseline)?.value ?? null;
}

/** Owner, 14 Nov 2026: the baseline a stored verdict or realized difference was worked out from. */
export interface BaselineUsed {
  source: 'counted' | 'corrected';
  /** the baseline value used: the counted metric or the approved corrected value (decimal string) */
  value: string;
  /** when the correction used was approved (ISO); null for the counted value */
  correctionApprovedAt: string | null;
}

/** The record of one baseline value: corrected when an approved correction supplied it, else counted. */
export function baselineUsedOf(
  value: Dec,
  correction: Pick<BaselineCorrection, 'decidedAt'> | null,
): BaselineUsed {
  return {
    source: correction ? 'corrected' : 'counted',
    value: formatDec(value),
    correctionApprovedAt: correction?.decidedAt ?? null,
  };
}

/** What the verification job observed in the action's verification window. */
export interface PostActionObservation {
  windowDays: number;
  recurrences: number;
  /** decimal string, seconds */
  observedLossSeconds: string;
}

/** How "expected" was scaled to the verification window: by run-hour exposure, else by calendar days. */
export type RealizedBasis = 'run_hours' | 'calendar_days';

export interface RealizedResult {
  metric: BaselineMetric;
  /** the baseline (the approved correction when there is one) scaled to the verification window (`basis`) (decimal string) */
  expected: string;
  /** the observed value of the metric in the verification window (decimal string) */
  observed: string;
  /** expected − observed: positive = fewer recurrences / less loss than the baseline (decimal string) */
  difference: string;
  /** always set by `realizedDifference`; absent on results stored before 13 Nov 2026 (scaled by calendar days) */
  basis?: RealizedBasis;
  /** always set by `realizedDifference`; absent on results stored before 14 Nov 2026 */
  baselineUsed?: BaselineUsed;
}

/** Whole days of a half-open window, at least a fraction of a day (never zero). */
export function windowDays(from: Date, to: Date): number {
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  if (!(days > 0)) throw new RangeError('the window must end after it starts');
  return days;
}

/** The run time of a verification window as the verdict reads it (`ExposureWindow`). */
export type RunTimeExposure = Pick<
  ExposureWindow,
  'exposureSeconds' | 'exposureBasis' | 'coverage'
>;

/** Seconds of an exposure when positive; null when absent, empty, non-numeric or zero. */
function positiveSeconds(seconds: string | undefined): Dec | null {
  const value = toDec(seconds);
  return value && value.gt(0) ? value : null;
}

/**
 * A zero run time is known when the window's running is recorded: the standby log of the spares (standby
 * basis), or state data covering at least part of the window (rca-exposure-v3, the coverage the verdict
 * uses). A window counted before state coverage, or without any state data, leaves it unknown.
 */
function zeroIsKnown(exposure: RunTimeExposure): boolean {
  if (exposure.exposureBasis === 'standby_running_time') return true;
  const coverage = toDec(exposure.coverage);
  return coverage !== null && coverage.gt(0);
}

/** Run seconds of the verification window when known (positive, or a known zero); null when unknown. */
function knownRunSeconds(
  exposure: RunTimeExposure | null | undefined,
): Dec | null {
  if (!exposure) return null;
  const seconds = toDec(exposure.exposureSeconds);
  if (seconds === null || seconds.lt(0)) return null;
  return seconds.gt(0) || zeroIsKnown(exposure) ? seconds : null;
}

/**
 * Owner and controller, 13 Nov 2026: the run-hour exposure the verdict uses (run seconds of the verification
 * window ÷ the run seconds frozen with the baseline, CA3), so a window known not to have run expects nothing;
 * calendar days only when an exposure is unknown: none on the baseline or its run time zero (nothing to scale
 * from), or the window's run time missing or without any state data. Partial coverage keeps run hours (the
 * verdict beside it says the evidence is short).
 */
function scaleOf(
  baseline: ActionBaseline,
  post: PostActionObservation,
  postExposure: RunTimeExposure | null | undefined,
): { scale: Dec; basis: RealizedBasis } {
  const before = positiveSeconds(baseline.window?.exposureSeconds);
  const after = knownRunSeconds(postExposure);
  if (before && after) return { scale: after.div(before), basis: 'run_hours' };
  return {
    scale: new Dec(post.windowDays).div(new Dec(baseline.windowDays)),
    basis: 'calendar_days',
  };
}

/**
 * RCA03 realized difference: the baseline scaled to the verification window (by run hours, else by calendar
 * days: `scaleOf`) minus what was observed. The baseline is the approved correction in force when there is
 * one, else the counted value, as in the verdict (CA3; owner, 13 Nov 2026), and the result records which
 * (owner, 14 Nov 2026). Kept apart from the person's claimed avoided loss and from the approved historical
 * loss of the ledger; the three are never added or netted.
 */
export function realizedDifference(
  baseline: ActionBaseline,
  post: PostActionObservation,
  postExposure?: RunTimeExposure | null,
): RealizedResult {
  const { scale, basis } = scaleOf(baseline, post, postExposure);
  // read as `effectivenessOf` reads `correctedBaseline`: an empty value keeps the counted one
  const inForce = correctionInForce(baseline);
  const correction = inForce?.value ? inForce : null;
  const value = new Dec(correction?.value ?? baseline.value);
  const expected = value.mul(scale);
  const observed =
    baseline.metric === 'recurrences'
      ? new Dec(post.recurrences)
      : new Dec(post.observedLossSeconds);
  return {
    metric: baseline.metric,
    expected: formatDec(expected),
    observed: formatDec(observed),
    difference: formatDec(expected.minus(observed)),
    basis,
    baselineUsed: baselineUsedOf(value, correction),
  };
}
