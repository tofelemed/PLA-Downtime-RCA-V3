import {
  EnginePolicy,
  Ledger,
  LossEvent,
  LossLineDraft,
  LossKind,
  PeriodAccounting,
  PeriodAccountingInput,
  RateVersion,
  TransitionStandard,
} from '../../../src/domain/accounting/accounting.types';
import { Dec, formatDec } from '../../../src/domain/actuals/decimal';
import { KpiDraft, KpiMetric } from '../../../src/domain/kpi/kpi.types';
import {
  computePeriodKpis,
  PeriodKpiInput,
} from '../../../src/domain/kpi/period-kpis';
import { StateSegment } from '../../../src/domain/reliability/unit-state';
import { BoundedInterval } from '../../../src/domain/time/interval-algebra';
import { OEE_POLICY_DEFAULT } from '../../../src/periods/engine-policy-bodies';

/**
 * Shared P5 engine fixture (F8): the HDPE-TRAIN Day shift of 3 Nov 2026 = 02:30Z–14:30Z (Asia/Tehran, UTC+03:30,
 * no DST); HD5502 at 28 t/h (plan 336 t), TRAIN-B at 24 t/h; standard HD5502 → TRAIN-B 7200 s. The policy is
 * the shipped `oee_policy` default, so a default change shows here. Not a spec.
 */
export const HD5502 = 'p-hd5502';
export const TRAIN_B = 'p-train-b';
const TEHRAN_OFFSET_MS = 3.5 * 3_600_000;

/** Tehran wall time on a date → UTC instant: '08:00' → 2026-11-03T04:30:00Z. */
export function tehran(hhmm: string, date = '2026-11-03'): Date {
  return new Date(Date.parse(`${date}T${hhmm}:00Z`) - TEHRAN_OFFSET_MS);
}

export const DAY_WIN: BoundedInterval = {
  start: tehran('06:00'),
  end: tehran('18:00'),
};
/** a closed period: every event of the shift is final */
export const AS_OF = new Date('2026-11-04T00:00:00Z');
const LONG_AGO = new Date('2026-01-01T00:00:00Z');

function rate(id: string, perHour: string): RateVersion[] {
  return [{ id, rate: perHour, timebase: 'h', from: LONG_AGO, to: null }];
}

export const HDPE_STANDARD: TransitionStandard = {
  id: 'std-hd5502-train-b',
  fromProductId: HD5502,
  toProductId: TRAIN_B,
  referenceSeconds: '7200',
  referenceOffgradeQuantity: null,
  offgradeUom: null,
  from: LONG_AGO,
  to: null,
};

/** the engine policy of the shipped `oee_policy` default */
export function defaultPolicy(over: Partial<EnginePolicy> = {}): EnginePolicy {
  return {
    microStopSeconds: OEE_POLICY_DEFAULT.microStopSeconds,
    derateComponent: OEE_POLICY_DEFAULT.derateComponent,
    plannedStopsInsideScheduleReduceAvailability:
      OEE_POLICY_DEFAULT.plannedStopsInsideScheduleReduceAvailability,
    overlapAllocation: OEE_POLICY_DEFAULT.overlapAllocation,
    transitionAllowanceInPlan: OEE_POLICY_DEFAULT.transitionAllowanceInPlan,
    epsilon: '0.000001',
    ...over,
  };
}

export interface ShiftOptions {
  /** good output; default null = no actuals (flag actuals_missing, no residual); when given, gross = good */
  good?: string;
  target?: string;
  policy?: Partial<EnginePolicy>;
  events?: LossEvent[];
  occurrences?: PeriodAccountingInput['occurrences'];
  flow?: PeriodAccountingInput['flow'];
}

/** One HD5502 slice (uom 't') over the Day shift, planning = sustained = 28 t/h, target 336 t. */
export function hdpeShift(over: ShiftOptions = {}): PeriodAccountingInput {
  const good = over.good ?? null;
  return {
    window: DAY_WIN,
    periodExcluded: false,
    periodExclusionKind: null,
    schedule: [],
    events: over.events ?? [],
    asOf: AS_OF,
    transitionStandards: [HDPE_STANDARD],
    policy: defaultPolicy(over.policy),
    occurrences: over.occurrences,
    flow: over.flow ?? null,
    slices: [
      {
        sliceId: 'slice-hd5502',
        window: DAY_WIN,
        uom: 't',
        productId: HD5502,
        sustainedRates: rate('sus-hd5502', '28'),
        planningRates: rate('plan-hd5502', '28'),
        target: over.target ?? '336',
        actuals: good === null ? null : { gross: good, good, uom: 't' },
        concurrent: false,
      },
    ],
  };
}

function baseEvent(
  id: string,
  from: string,
  to: string,
  over: Partial<LossEvent>,
): LossEvent {
  return {
    eventId: id,
    revisionId: `rev-${id}`,
    revision: 1,
    occurrenceId: id,
    physicalType: 'downtime',
    start: tehran(from),
    end: tehran(to),
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
    ...over,
  };
}

/** a full unplanned availability stop, occurrenceId = id */
export function stop(
  id: string,
  from: string,
  to: string,
  over: Partial<LossEvent> = {},
): LossEvent {
  return baseEvent(id, from, to, over);
}

/** a fractional slowdown (derate) */
export function derate(
  id: string,
  from: string,
  to: string,
  fraction: string,
  over: Partial<LossEvent> = {},
): LossEvent {
  return baseEvent(id, from, to, {
    physicalType: 'slowdown',
    oeeComponent: 'performance',
    impactMode: 'fractional',
    impactFraction: fraction,
    ...over,
  });
}

/** an HD5502 → TRAIN-B grade change with no off-grade quantity */
export function gradeChange(
  id: string,
  from: string,
  to: string,
  over: Partial<LossEvent> = {},
): LossEvent {
  return baseEvent(id, from, to, {
    physicalType: 'grade_transition',
    scheduleClass: 'planned',
    oeeComponent: 'performance',
    impactMode: 'measured',
    quantity: '0',
    transition: { fromProductId: HD5502, toProductId: TRAIN_B },
    ...over,
  });
}

/** 8 decimal places, as the specs state quantities */
export function eightDp(value: Dec): string {
  return value.toFixed(8);
}

/** Σ quantity of the ledger's lines of one kind, 8 dp; '0.00000000' when none */
export function sumKind(
  result: PeriodAccounting,
  ledger: Ledger,
  kind: LossKind,
): string {
  const total = result.lines
    .filter((l) => l.ledger === ledger && l.kind === kind)
    .reduce((sum, l) => sum.plus(l.quantity), new Dec(0));
  return eightDp(total);
}

/** the ledger's unaccounted residual (Σ over slices), 8 dp */
export function residualOf(result: PeriodAccounting, ledger: Ledger): string {
  const total = result.totals
    .filter((t) => t.ledger === ledger)
    .reduce((sum, t) => sum.plus(t.residual ?? 0), new Dec(0));
  return eightDp(total);
}

/** the period (totals) and line flags of one ledger */
export function flagsOf(result: PeriodAccounting, ledger: Ledger): string[] {
  const totals = result.totals
    .filter((t) => t.ledger === ledger)
    .flatMap((t) => t.flags);
  const lines = result.lines
    .filter((l) => l.ledger === ledger)
    .flatMap((l) => l.flags);
  return [...new Set([...totals, ...lines])];
}

/** the ledger's lines (residual included) */
export function linesOf(
  result: PeriodAccounting,
  ledger: Ledger,
): LossLineDraft[] {
  return result.lines.filter((l) => l.ledger === ledger);
}

export interface KpiOptions {
  /** Tehran wall times [from, to) of unknown state time; the rest of the shift is known running */
  unknown?: [string, string];
}

function timelineOf(unknown: [string, string]): StateSegment[] {
  const [from, to] = [tehran(unknown[0]), tehran(unknown[1])];
  const known = (start: Date, end: Date): StateSegment[] =>
    end > start ? [{ start, end, state: 'running', unknownReason: null }] : [];
  return [
    ...known(DAY_WIN.start, from),
    { start: from, end: to, state: 'unknown', unknownReason: 'no_data' },
    ...known(to, DAY_WIN.end),
  ];
}

/** the KPI engine input of an accounting input (no ledger totals, occurrences or failures) */
export function kpiInput(
  input: PeriodAccountingInput,
  options: KpiOptions = {},
): PeriodKpiInput {
  return {
    accounting: input,
    totals: [],
    occurrences: [],
    failures: [],
    ...(options.unknown ? { stateTimeline: timelineOf(options.unknown) } : {}),
  };
}

/** the run's KPIs of an accounting input */
export function kpisOf(input: PeriodAccountingInput): KpiDraft[] {
  return computePeriodKpis(kpiInput(input));
}

/** a period-level KPI value, 8 dp; null when absent or unavailable */
export function kpiValue(
  kpis: readonly KpiDraft[],
  metric: KpiMetric,
): string | null {
  const kpi = kpis.find(
    (k) => k.metric === metric && k.scope.level === 'period',
  );
  return kpi?.value ? eightDp(kpi.value) : null;
}

/** numerator and denominator of a period-level KPI, as plain decimals ('36000'); null when absent */
export function kpiTerms(
  input: PeriodAccountingInput,
  metric: KpiMetric,
): { numerator: string | null; denominator: string | null } | null {
  const kpi = kpisOf(input).find(
    (k) => k.metric === metric && k.scope.level === 'period',
  );
  if (!kpi) return null;
  return {
    numerator: kpi.numerator === null ? null : formatDec(kpi.numerator),
    denominator: kpi.denominator === null ? null : formatDec(kpi.denominator),
  };
}
