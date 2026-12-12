import { Dec, toDec } from '../actuals/decimal';
import {
  LedgerTotals,
  PeriodAccountingInput,
  Segment,
  SliceInput,
} from '../accounting/accounting.types';
import { isPartialImpact, segmentSlice } from '../accounting/segmentation';
import { occurrenceThresholds } from '../accounting/micro-stop-threshold';
import { BoundedInterval } from '../time/interval-algebra';
import { downtimeBreakdown } from './downtime-breakdown';
import { downtimeInputOf, periodSlice } from './downtime-inputs';
import {
  DowntimeInput,
  downtimeMeasures,
  equivalentAtOriginKpis,
  equivalentDowntimeKpi,
  OccurrenceSpan,
} from './downtime-measures';
import {
  declaredOutputOf,
  DeclaredOutput,
  declaredPeriodIdeal,
  declaredSliceIdeal,
} from './declared-output';
import { idealTimes, IdealTimes, TimeTerms, timeTerms } from './ideal-time';
import { KnownTimeTerms, knownTimeTerms, Timeline } from './known-time';
import { markUnknownExcluded, unknownSecondsOf } from './unknown-time';
import { mtbfExposure } from '../reliability/stop-definition';
import { KpiDraft, KpiScope } from './kpi.types';
import { unavailable } from './kpi-values';
import { operationalOee } from './operational-oee';
import { reconciledFromTotals, sumReconciled } from './reconciled-terms';
import { reconciledOee } from './reconciled-oee';
import { FailureSpan, reliability } from './reliability';
import { stateKpis } from './state-kpis';
import { StateSegment } from '../reliability/unit-state';
import { StandbyExposure } from './standby-mtbf';

/** Bumped whenever a KPI rule changes (part of the calculation run's engine version and input hash). */
// 2.7.9: standby MTBF on own running time, controllable availability and incidents counted once (SME D9 / D15 / D5) together
// 2.7.10: plan 1.10 reduced-rate state counts as running time in the state coverage / availability bounds
// 2.7.11: D-T5 weighted multi-reason stops split their downtime by reason weight in the breakdown by reason
// 2.8.0: P5 5.4 (P05) — reconciled OEE compares slice units ignoring case and spaces (uomEquals)
// 2.8.1: P5 5.6 (D03) — idle-coded stop time leaves the KPI scheduled time; performance-coded stops are micro-stops
// 2.8.2: P5 5.11 (D01, D06) — downtime allocation first-out by occurrence start; derateComponent availability counts
//        the capped derate fractions as stopped time, as the ledger does
// 2.9.0: P5 5.12 (D04, D08, D09, O3, O5) — OEE / scheduled / controllable availability, onstream and MTBF exposure net
//        of unknown state time (rows marked unknownTimeExcluded; P and OEE provisional unknown_time_in_run, no_known_time);
//        derived starvation in OEE availability, downtime analysis on recorded stops; planned overrun unplanned
// 2.9.1: P5 5.9 (T04, T9.1) — state coverage follows the schedule spans only, never the stored period exclusion flag
// 2.10.0: P5 phase merge — minor bump over fix/foundation's 2.7.11 for the P5 KPI changes (2.8.0–2.9.1)
// 2.10.1: P5 review M1 — net of unknown time, stopped time is capped at S − U (run time never below 0)
// 2.10.2: P5 exit (O3) — downtime_in_schedule keeps every stop second inside the schedule (not capped at S − U);
//         the onstream factor numerator is clamped at 0
// 2.11.0: P7 7.5 (D10, D14) — one stop and failure definition (unknown class is unplanned); coded ratio without
//         micro-stops; one MTBF exposure (scheduled − stop seconds; micro-stops and derates are operating time)
// 2.12.0: P7 7.7a (F06) — OEE availability from per-cause starvation (derived occurrence spans, first-out)
// 2.13.0: P7 7.7b (F04, F05) — OEE availability from fractional and buffered starvation
// 2.13.1: P7 review I1 — buffered starvation spans from one cover per continuous upstream outage
// 2.14.0: P7 7.7d (D-P7-9) — O5 ended: derived starvation in DA measures with origin rows; not in coded ratio;
//         controllable availability = run ÷ (scheduled − external stop time) (01 §19, T7d.1)
// 2.14.1: P7+P8 merge — both sides bumped from 2.10.1 (P5 exit 2.10.2, P7 2.11.0–2.14.0); one patch past both
// 2.14.2: P7 review part 2 I1 — OEE availability and DA measures from starvation where a supplier's trip, not its
//         earlier derate, takes the full-stop pieces
// 2.14.3: P7 review part 2 I2 — controllable availability takes the external stop time from the first-out
//         allocation that downtime_external uses (an own stop inside external time stays external)
// 2.14.4: P7 review part 2 M3 — derived stop onset, duration and micro-stop test over full-stop pieces only
// 2.14.5: fix wave 9 — a declared run's reconciled PLA OEE gives the reason declared_basis (owner OEE decision
//         2026-12-08: the declared basis keeps the capacity figures out), not capacity_ledger_missing
// 2.14.6: final wave 1 (D-P7-9) — a derived stop inside one of the unit's own recorded stops (a recorded twin) is
//         counted once, as the recorded stop: stop_count, carry_in_count and mean_stop_duration no longer take both
// 2.14.7: final wave 9 (OD9 for equivalent downtime) — the derived starvation part of downtime_equivalent per origin
//         unit as reason cells with their origin, so a multi-unit scope holding the origin counts it there only
// 2.15.0: MQTT simplification T5 (owner decision 2026-12-12) — a declared run's operational OEE takes its good output V
//         from the chosen production-loss event's declared actual (gross unknown: P and Q unavailable); without a
//         declared actual it keeps the measured slice actuals
export const KPI_ENGINE_VERSION = '2.15.0';

export interface PeriodKpiInput {
  /** the accounting input of the same run (window, schedule, events, slices, policy, asOf) */
  accounting: PeriodAccountingInput;
  /** the run's ledger totals (capacity ledger feeds the reconciled OEE) */
  totals: readonly LedgerTotals[];
  /** downtime occurrences touching the window, full extent */
  occurrences: readonly OccurrenceSpan[];
  /** functional-failure candidates touching the window (D13) */
  failures: readonly FailureSpan[];
  /** SME D1 / D2: the unit's state timeline; null / absent = no state mapping (no coverage KPIs) */
  stateTimeline?: readonly StateSegment[] | null;
  /** SME D9: standby assets of the unit with their own runs (their MTBF exposure) */
  standby?: readonly StandbyExposure[];
}

interface SliceTerms {
  slice: SliceInput;
  /** the slice's atomic segments clipped to the period window */
  segments: Segment[];
  time: TimeTerms;
  ideal: IdealTimes;
  /** D08: unknown state seconds taken off the slice's scheduled time */
  unknown: Dec;
}

const PERIOD: KpiScope = { level: 'period' };

function actualsIncomplete(slice: SliceInput): boolean {
  const state = slice.actuals?.qualityState;
  return state !== undefined && state !== null && state !== 'complete';
}

function sliceTerms(
  input: PeriodAccountingInput,
  window: BoundedInterval,
  timeline: Timeline,
  declared: DeclaredOutput | null,
): SliceTerms[] {
  return input.slices.flatMap((slice) => {
    const start =
      slice.window.start > window.start ? slice.window.start : window.start;
    const end = slice.window.end < window.end ? slice.window.end : window.end;
    const clipped = {
      ...slice,
      window: { start, end: end > start ? end : start },
    };
    const segments = segmentSlice(input, clipped);
    const known = knownTimeTerms(
      segments,
      input.policy.derateComponent,
      timeline,
    );
    const ideal = declared
      ? declaredSliceIdeal(
          { slice: clipped, segments },
          input.slices.length,
          declared,
        )
      : idealTimes(clipped, segments);
    return [
      { slice, segments, time: known.time, unknown: known.unknown, ideal },
    ];
  });
}

/** Σ U and Σ V over sequential product slices (ideal-time weighting); concurrent streams are not combined. */
function combinedIdeal(slices: readonly SliceTerms[]): IdealTimes {
  const none = (reason: string): IdealTimes => ({
    idealGross: null,
    idealGood: null,
    grossReason: reason,
    goodReason: reason,
  });
  if (slices.length === 0) return none('no_slices');
  if (slices.some((s) => s.slice.concurrent)) return none('concurrent_streams');
  const total = (pick: (i: IdealTimes) => Dec | null) =>
    slices.reduce<Dec | null>((sum, s) => {
      const value = pick(s.ideal);
      return sum === null || value === null ? null : sum.plus(value);
    }, new Dec(0));
  const firstReason = (pick: (i: IdealTimes) => string | null) =>
    slices.map((s) => pick(s.ideal)).find((r) => r !== null) ?? null;
  return {
    idealGross: total((i) => i.idealGross),
    idealGood: total((i) => i.idealGood),
    grossReason: firstReason((i) => i.grossReason),
    goodReason: firstReason((i) => i.goodReason),
  };
}

/** Why a slice's output is provisional: the declared actual's own state, else the measured actuals' state. */
function sliceProvisional(
  slice: SliceInput,
  declared: DeclaredOutput | null,
): string | null {
  if (declared) return declared.provisional;
  return actualsIncomplete(slice) ? 'actuals_incomplete' : null;
}

function oeeKpis(
  period: KnownTimeTerms,
  slices: readonly SliceTerms[],
  declared: DeclaredOutput | null,
): KpiDraft[] {
  const incomplete = slices
    .map((s) => sliceProvisional(s.slice, declared))
    .find((reason) => reason !== null);
  const periodKpis = operationalOee(
    {
      ...period.time,
      ...(declared
        ? declaredPeriodIdeal(slices, declared)
        : combinedIdeal(slices)),
      provisional: incomplete ?? null,
      unknownInRun: period.unknown.gt(0),
    },
    PERIOD,
  );
  const perSlice = slices.flatMap((s) =>
    operationalOee(
      {
        ...s.time,
        ...s.ideal,
        provisional: sliceProvisional(s.slice, declared),
        unknownInRun: s.unknown.gt(0),
      },
      sliceScope(s.slice),
    ),
  );
  return [...periodKpis, ...perSlice];
}

function sliceScope(slice: SliceInput): KpiScope {
  return {
    level: 'slice',
    sliceId: slice.sliceId,
    productId: slice.productId ?? null,
  };
}

function reconciledKpis(input: PeriodKpiInput): KpiDraft[] {
  const basis = {
    epsilon: new Dec(input.accounting.policy.epsilon),
    declared: input.accounting.policy.lossBasis === 'declared',
  };
  const perSlice = input.accounting.slices.map((slice) => ({
    slice,
    terms: reconciledFromTotals(slice, input.totals, basis),
  }));
  return [
    ...reconciledOee(sumReconciled(perSlice), PERIOD),
    ...perSlice.flatMap((p) => reconciledOee(p.terms, sliceScope(p.slice))),
  ];
}

function coverageKpi(slices: readonly SliceInput[]): KpiDraft {
  const target = { metric: 'coverage' as const, scope: PERIOD };
  const ratios = slices.map((s) => toDec(s.actuals?.coverageRatio ?? null));
  if (slices.length === 0)
    return unavailable(
      target,
      { numerator: null, denominator: null },
      'no_slices',
    );
  if (ratios.some((r) => r === null)) {
    return unavailable(
      target,
      { numerator: null, denominator: null },
      'coverage_unknown',
    );
  }
  const lowest = Dec.min(...(ratios as Dec[]));
  return {
    ...target,
    numerator: null,
    denominator: null,
    value: lowest,
    unit: 'ratio',
    quality: lowest.lt(1) ? 'provisional' : 'ok',
    reason: lowest.lt(1) ? 'actuals_coverage_below_1' : null,
    cohort: { basis: 'lowest actuals coverage of the slices' },
  };
}

/**
 * All KPIs of one period and calculation run (plan 2.7; pure, decimal): operational OEE for the period and
 * each product slice, the reconciled PLA OEE from the capacity ledger, downtime measures and breakdowns,
 * reliability, and the actuals coverage. Like the ledgers, a running period uses its whole window (open
 * stops measured to the run instant); its draft revision makes every report of it provisional.
 */
export function computePeriodKpis(input: PeriodKpiInput): KpiDraft[] {
  const accounting = input.accounting;
  const timeline = input.stateTimeline ?? null;
  const period = periodTerms(accounting, timeline);
  // D-P7-9 (7.7d, ends O5): the downtime analysis takes every stopping event, derived starvation included
  const downtimeInput = downtimeInputOf(input, timeline, period);
  const downtime = downtimeMeasures(downtimeInput);
  // owner decision 2026-12-12: a declared run's OEE good output is the declared actual when the period has one
  const declared = declaredOutputOf(accounting);
  const drafts = [
    ...oeeKpis(
      period,
      sliceTerms(accounting, accounting.window, timeline, declared),
      declared,
    ),
    ...reconciledKpis(input),
    ...downtime.kpis,
    ...equivalentKpis(accounting),
    ...downtimeBreakdown(downtimeInput, downtime.allocated),
    ...reliabilityOf(
      input,
      downtimeInput,
      mtbfExposureOf(accounting, timeline),
    ),
    coverageKpi(accounting.slices),
    ...(timeline ? stateKpis(accounting, timeline) : []),
  ];
  // D08 / T12.4: these rows are net of unknown time already; report SQL must not take it off again
  return timeline ? drafts.map(markUnknownExcluded) : drafts;
}

/** Equivalent downtime of the period and its derived starvation part per origin unit (final wave 9, OD9). */
function equivalentKpis(accounting: PeriodAccountingInput): KpiDraft[] {
  const partial = accounting.events.filter(isPartialImpact);
  return [
    equivalentDowntimeKpi(accounting.window, accounting.asOf, partial),
    ...equivalentAtOriginKpis(accounting.window, accounting.asOf, partial),
  ];
}

/**
 * D10 (7.5): the one MTBF exposure — scheduled seconds minus stop seconds (derived starvation is stopped time, D-P7-9),
 * net of unknown state time (D08). Derates stay operating time whatever `derateComponent` says (stops only, as
 * `performance`).
 */
function mtbfExposureOf(input: PeriodAccountingInput, timeline: Timeline) {
  const segments = segmentSlice(input, periodSlice(input.window));
  const terms = timeTerms(segments, 'performance');
  return mtbfExposure({
    scheduledSeconds: terms.scheduled,
    stopSeconds: terms.stopped,
    unknownSeconds: timeline ? unknownSecondsOf(timeline, segments) : undefined,
  });
}

/** MTBF / MTTR over the one MTBF exposure (D10); failures are the unit's own (derived time never is one). */
function reliabilityOf(
  input: PeriodKpiInput,
  downtimeInput: DowntimeInput,
  exposure: Dec,
): KpiDraft[] {
  const accounting = input.accounting;
  return reliability({
    window: accounting.window,
    asOf: accounting.asOf,
    failures: input.failures,
    exposure,
    microStopSeconds: accounting.policy.microStopSeconds,
    microStopSecondsByOccurrence: occurrenceThresholds(
      downtimeInput.events,
      accounting.policy,
    ),
    standby: input.standby,
  });
}

/** S and D of the period, net of unknown state time (D08). */
function periodTerms(
  input: PeriodAccountingInput,
  timeline: Timeline,
): KnownTimeTerms {
  return knownTimeTerms(
    segmentSlice(input, periodSlice(input.window)),
    input.policy.derateComponent,
    timeline,
  );
}
