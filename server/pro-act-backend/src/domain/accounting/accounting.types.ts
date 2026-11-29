import { RateTimebase } from '../actuals/actuals.types';
import { Dec } from '../actuals/decimal';
import { QualityClasses } from '../actuals/period/quality-classes';
import { DeclaredFigures } from '../events/declared-figures';
import { ReasonWeight } from '../events/reason-weights';
import { BoundedInterval } from '../time/interval-algebra';
import { DeclaredEnginePolicy, ReasonComponents } from './declared.types';

/** The two loss ledgers of ACC01 (distinct baselines). */
export const LEDGERS = ['capacity', 'plan'] as const;
export type Ledger = (typeof LEDGERS)[number];

export const LOSS_KINDS = [
  'schedule_exclusion',
  'availability',
  'performance',
  'quality',
  'residual',
  'gain',
  'tolerance_adjustment',
  'unaccounted_classified',
  'bridge',
  /** LA-08: transition loss within the approved transition standard (planned allowance) */
  'transition_allowance',
  /** LA-08: transition loss beyond the standard (`transition_overrun`) or without one (`no_transition_standard`) */
  'transition_excess',
  /**
   * SME R9: evidence-backed reversal of an erroneous approved line of an earlier period of the unit. A
   * correction memo: it never enters this period's balance (never a balancing line), it is shown apart.
   */
  'reversal',
] as const;
export type LossKind = (typeof LOSS_KINDS)[number];

/** Kinds that may carry a negative quantity (ACC01: residual signed, never clamped). */
export const SIGNED_KINDS: ReadonlySet<LossKind> = new Set([
  'residual',
  'gain',
  'bridge',
  'reversal',
]);

/** SME R9: kinds outside the period's plan identity (target − actual = attributed + residual). */
export const MEMO_KINDS: ReadonlySet<LossKind> = new Set(['reversal']);

export const LOSS_BASES = [
  'sustained_rate',
  'planning_rate',
  'measured',
  'declared',
] as const;
export type LossBasis = (typeof LOSS_BASES)[number];

/** An approved rate version in force over `[from, to)` (to null = open). */
export interface RateVersion {
  id: string;
  rate: string;
  timebase: RateTimebase;
  from: Date;
  to: Date | null;
}

/** A stored shift instance overlapping the period (excluded = schedule-exclusion bucket). */
export interface ScheduleSpan {
  start: Date;
  end: Date;
  excluded: boolean;
  exclusionKind: string | null;
}

export type LossEventType =
  | 'downtime'
  | 'slowdown'
  | 'quality_loss'
  | 'grade_transition'
  /** declared mode: the OT system's shortfall over the accounting period (no stop, no rate) */
  | 'production_loss';

/** The product change a `grade_transition` event records (directional: from → to). */
export interface GradeChange {
  fromProductId: string;
  toProductId: string;
  /** SME E1: catalyst family of the change (event, else unknown); absent / null = not recorded */
  catalystFamily?: string | null;
  /** SME E1: operating mode of the change (event, else the production context's profile mode) */
  operatingMode?: string | null;
}

/**
 * An approved, effective-dated entry of the unit's transition matrix (SME E1): the reference duration
 * of one directional product change and, optionally, the reference off-grade quantity it makes.
 */
export interface TransitionStandard {
  id: string;
  fromProductId: string;
  toProductId: string;
  referenceSeconds: string;
  referenceOffgradeQuantity: string | null;
  /** SME E1: catalyst family the entry applies to; absent / null = any */
  catalystFamily?: string | null;
  /** SME E1: operating mode the entry applies to; absent / null = any */
  operatingMode?: string | null;
  from: Date;
  to: Date | null;
}

/**
 * SME E6 / LA-10: one stream (a parallel train or line of the unit) running one product over
 * `[start, end)` (end null = still running) with the share of the unit's rate it provides there. The
 * loader cuts runs at stream-version boundaries, so the share is constant over a run.
 */
export interface StreamRun {
  streamId: string;
  productId: string;
  /** share of the unit's rate the stream provides, (0, 1] (decimal string) */
  share: string;
  start: Date;
  end: Date | null;
}

/**
 * SME E2: an approved, effective-dated route of the plant's material-flow map: `fromUnitId` feeds
 * `toUnitId` through an optional buffer (silo) with usable inventory and the downstream draw rate.
 */
export interface FlowRoute {
  fromUnitId: string;
  toUnitId: string;
  /** `feed`: required supply; `alternate`: another route that can keep the downstream unit fed */
  role: 'feed' | 'alternate';
  /** usable buffer inventory when no level is recorded (decimal string); null = no buffer */
  usableInventory: string | null;
  /** lowest operating level: a recorded level is usable only above it; null = 0 */
  minLevel: string | null;
  /** downstream draw from the buffer at full rate, inventory unit per hour; null = no buffer */
  drawRatePerHour: string | null;
  from: Date;
  to: Date | null;
}

/** SME E2: a recorded buffer (silo) level of a route at an instant. */
export interface BufferLevel {
  fromUnitId: string;
  toUnitId: string;
  at: Date;
  level: string;
}

/** SME E2: what upstream propagation reads for the period's unit. */
export interface FlowInput {
  unitId: string;
  routes: readonly FlowRoute[];
  /** recorded stopping downtime of every unit upstream of `unitId` */
  upstreamStops: ReadonlyArray<{ unitId: string; event: LossEvent }>;
  levels: readonly BufferLevel[];
  /** a recorded level older than this at a stop's start is not used (configured inventory applies) */
  maxLevelAgeSeconds: number;
  /** upstream levels followed at most (`FLOW_MAX_DEPTH`; a longer chain is a configuration error, not a plant) */
  maxDepth: number;
}

/** A loss-explaining event revision effective at run time (evidence of ACC05). */
export interface LossEvent {
  eventId: string;
  /** `event_revisions.id` of the latest revision; null for events that never had one */
  revisionId: string | null;
  revision: number | null;
  occurrenceId: string;
  physicalType: LossEventType;
  start: Date;
  end: Date | null;
  scheduleClass: string;
  oeeComponent: string;
  impactMode: string;
  impactFraction: string | null;
  quantity: string | null;
  reasonCodeId: string | null;
  impactCodeId: string | null;
  failureMode: string | null;
  /** asset of the event (plan 2.7 breakdowns); absent in 2.5 fixtures */
  assetId?: string | null;
  /**
   * SME D4: approved end of a planned stop's window, frozen before the work; time after it is an unplanned
   * extension of the same stop (maintenance overrun). Null = no approved window recorded.
   */
  plannedEnd?: Date | null;
  /** LA-08: products of a `grade_transition` event; absent / null for every other event */
  transition?: GradeChange | null;
  /** SME Q10: the stop this ramp-up / startup-quality event recovers from (its lines name that stop) */
  recoveryOfEventId?: string | null;
  /** SME D6: asset type of the event's asset (micro-stop threshold per asset class); absent in older fixtures */
  assetClass?: string | null;
  /** SME D6: code of the reason (a trip reason is never a micro-stop) */
  reasonCode?: string | null;
  /** SME D8: failure severity (a functional failure is never a micro-stop) */
  failureSeverity?: string | null;
  /** SME E3: disposition class of a `quality_loss` event (downgrade / scrap / rework); absent = none */
  dispositionClass?: string | null;
  /** SME E6: the stream the event happened on; null / absent = the whole unit (every stream) */
  streamId?: string | null;
  /** SME E2: set on derived starvation — the upstream unit whose stop it propagates (the cause is that stop) */
  starvedFrom?: string | null;
  /** D-T5: the reasons a coder split the stop across (Σ weight = 1); absent / null = `reasonCodeId` alone */
  reasonWeights?: readonly ReasonWeight[] | null;
  /** D-T5: set on the per-reason part of a weighted stop (`splitByReasons`): its reason and weight */
  weightedReason?: ReasonWeight | null;
  /** declared mode: the figures of a `production_loss` event; absent / null for every other event */
  declaredFigures?: DeclaredFigures | null;
  investigationPending?: boolean;
  /** declared mode: when the event was recorded (the tie-break between duplicate declarations) */
  createdAt?: Date;
}

/** The actuals of a slice (2.4 result of the run's actuals run). */
export interface SliceActualsInput {
  gross: string | null;
  good: string | null;
  uom: string | null;
  /** 2.4 quality state and coverage (plan 2.7 data quality); absent in 2.5 fixtures */
  qualityState?: string | null;
  coverageRatio?: string | null;
  /** SME E3: the slice's disposition class breakdown (actuals 2.4.2); absent / null = none */
  classes?: QualityClasses | null;
}

export interface SliceInput {
  sliceId: string;
  window: BoundedInterval;
  uom: string | null;
  /** null = the slice has no profile */
  sustainedRates: RateVersion[] | null;
  planningRates: RateVersion[];
  /** plan period target of the slice; null = no plan */
  target: string | null;
  actuals: SliceActualsInput | null;
  /** another slice shares the same window (concurrent products) */
  concurrent: boolean;
  /** product of the slice (plan 2.7 KPI scope); absent in 2.5 fixtures */
  productId?: string;
}

/** `oee_policy` (D04) and `reconciliation_tolerance` (D06) values the engine applies. */
/**
 * How overlapping stops share a segment (SME Q11: allocate once, by a stated rule): `equal_share` splits
 * it equally between the causes; `first_out` gives it to the cause that started first.
 */
export type OverlapAllocation = 'equal_share' | 'first_out';

/**
 * Whether the plan target already allows for grade transitions within their approved standard (LA-08,
 * ISO 22400 / GE PLA: a planned grade change within its standard is planned time): `planned` = the plan
 * deducted the standard transition time, so the allowance is no plan-ledger loss (only the overrun is);
 * `loss` = the plan did not, so the allowance explains part of the plan gap. The capacity ledger shows
 * both either way.
 */
export type TransitionAllowanceInPlan = 'planned' | 'loss';

export interface EnginePolicy extends DeclaredEnginePolicy {
  /** absent = `equal_share` (the rule of every policy version written before the option existed) */
  overlapAllocation?: OverlapAllocation;
  microStopSeconds: number;
  /** SME D6: threshold per asset class (asset type), overriding `microStopSeconds`; absent = unit threshold only */
  microStopSecondsByAssetClass?: Readonly<Record<string, number>>;
  /** SME D6: reason codes of process trips, always availability events whatever their length */
  tripReasonCodes?: readonly string[];
  derateComponent: 'performance' | 'availability';
  plannedStopsInsideScheduleReduceAvailability: boolean;
  epsilon: string;
  /** absent = `loss` (the rule of every policy version written before the option existed) */
  transitionAllowanceInPlan?: TransitionAllowanceInPlan;
}

export interface PeriodAccountingInput {
  window: BoundedInterval;
  periodExcluded: boolean;
  periodExclusionKind: string | null;
  schedule: ScheduleSpan[];
  events: LossEvent[];
  slices: SliceInput[];
  /** running events are measured to here (≤ period end) */
  asOf: Date;
  policy: EnginePolicy;
  /** LA-08: the unit's approved transition standards overlapping the period; absent = none */
  transitionStandards?: readonly TransitionStandard[];
  /**
   * SME E6 / LA-10: the unit's stream runs overlapping the period; absent / empty = no streams configured
   * (every slice uses its whole window, the 2.5 behaviour)
   */
  streamRuns?: readonly StreamRun[];
  /** SME E2: the material-flow map upstream of the unit; absent = no routes into it (no propagation) */
  flow?: FlowInput | null;
  /** declared mode: default OEE component of every reason the period's events name; absent = none */
  reasonComponents?: ReasonComponents;
  /**
   * full extent of each stop occurrence over all its events, also those outside the window (DT-09):
   * a split child inside the window is a micro-stop only if the whole occurrence is short
   */
  occurrences?: ReadonlyArray<{
    occurrenceId: string;
    start: Date;
    end: Date | null;
  }>;
}

/** One cause of a segment with its share (Σ shares of a segment = 1). */
export interface SegmentCause {
  event: LossEvent;
  share: Dec;
}

/** Atomic segment: no schedule, stop, rate or claim boundary inside it (ACC02). */
export interface Segment {
  start: Date;
  end: Date;
  seconds: Dec;
  excluded: boolean;
  exclusionKind: string | null;
  sustained: RateVersion | null;
  planning: RateVersion | null;
  /** availability stops (≥ micro-stop threshold), one cause per occurrence */
  stops: SegmentCause[];
  /** micro-stops (performance) active in the segment */
  microStops: SegmentCause[];
  /** fractional derates active in the segment */
  derates: LossEvent[];
  /** grade transitions active in running time (they take the segment's capacity, LA-08) */
  transitions: SegmentCause[];
  /** SME E6: share of the unit's rate this segment's stream gives the slice; absent = the whole unit (1) */
  capacityShare?: Dec;
  /** SME E6: the stream of the segment; absent = no streams configured */
  streamId?: string;
}

export interface EvidenceDraft {
  eventId: string;
  eventRevisionId: string | null;
  occurrenceId: string;
  share: string;
  clippedStart: Date;
  clippedEnd: Date;
}

export interface LossLineDraft {
  ledger: Ledger;
  kind: LossKind;
  sliceId: string;
  segmentStart: Date;
  segmentEnd: Date;
  quantity: Dec;
  uom: string | null;
  basis: LossBasis;
  rateVersionId: string | null;
  /** UX D-2: the rate value the quantity was computed with (set by `withAppliedRates`; absent = none) */
  appliedRate?: { value: string; timebase: string };
  cause: LossEvent | null;
  scheduleClass: string | null;
  oeeComponent: string | null;
  flags: string[];
  evidence: EvidenceDraft[];
  autoKey: string;
}

/** Totals of one slice and ledger (`period_ledger_totals`); null = not computable. */
export interface LedgerTotals {
  sliceId: string;
  ledger: Ledger;
  uom: string | null;
  capacity: Dec | null;
  exclusion: Dec | null;
  availability: Dec | null;
  performance: Dec | null;
  quality: Dec | null;
  good: Dec | null;
  gain: Dec | null;
  attributed: Dec | null;
  residual: Dec | null;
  target: Dec | null;
  actual: Dec | null;
  gap: Dec | null;
  overproduction: Dec | null;
  overAccounted: Dec | null;
  /**
   * Plan ledger with `transitionAllowanceInPlan = planned`: Σ transition allowance (within the standard)
   * the plan target already allows for — information, not a loss line. Null otherwise.
   */
  plannedTransition: Dec | null;
  flags: string[];
}

export interface ValidationIssue {
  code: string;
  message: string;
  sliceId: string | null;
}

export interface PeriodAccounting {
  lines: LossLineDraft[];
  totals: LedgerTotals[];
  issues: ValidationIssue[];
  segmentCount: number;
}
