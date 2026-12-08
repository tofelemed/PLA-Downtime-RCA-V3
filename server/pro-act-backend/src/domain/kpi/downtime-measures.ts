import { occurrenceStarts } from '../accounting/occurrence-starts';
import { Dec, secondsBetween, ZERO } from '../actuals/decimal';
import { LossEvent, OverlapAllocation } from '../accounting/accounting.types';
import { BoundedInterval } from '../time/interval-algebra';
import { allocateDowntime, CauseSeconds } from './downtime-allocation';
import { TimeTerms } from './ideal-time';
import { KpiDraft, KpiScope, StopKind } from './kpi.types';
import { amountKpi, ratioKpi, sum } from './kpi-values';

/** A stop occurrence with its full extent over all its events (split children included). */
export interface OccurrenceSpan {
  occurrenceId: string;
  start: Date;
  /** null = still open */
  end: Date | null;
}

export interface DowntimeInput {
  /** the period window */
  window: BoundedInterval;
  /** open stops are measured to this instant */
  asOf: Date;
  /** downtime events touching the window */
  events: readonly LossEvent[];
  /** occurrences shorter than the micro-stop threshold (D04, KPI02) */
  microOccurrences: ReadonlySet<string>;
  occurrences: readonly OccurrenceSpan[];
  /**
   * D-P7-9 (final wave 1): derived occurrences lying inside one of the unit's own recorded stops (a twin recorded at
   * the unit) — the same stop, left out of the counts and the mean duration; absent = none
   */
  twinOccurrences?: ReadonlySet<string>;
  /** S and D with every stop inside the schedule counted (scheduled availability) */
  scheduled: TimeTerms;
  /**
   * O3: stop seconds inside the schedule before unknown time is taken off; a stop inside unknown time is still a
   * stop (`downtime_in_schedule`), only the availability terms are capped at S − U. Absent = `scheduled.stopped`.
   */
  stoppedInSchedule?: Dec;
  /**
   * SME D15 / 01 §19: stop seconds inside the schedule charged to stops classed external by the first-out allocation
   * that `downtime_external` uses (P7 review part 2 I2); absent = not reported
   */
  externalStopped?: Dec;
  /** how overlapping stops share time (SME Q11), as in the ledgers */
  overlapAllocation?: OverlapAllocation;
  /** D08: unknown state seconds of the period, taken off the onstream factor's calendar time; absent = 0 */
  unknownSeconds?: Dec;
}

const PERIOD: KpiScope = { level: 'period' };

export function stopKindOf(
  input: DowntimeInput,
  occurrenceId: string,
): StopKind {
  return input.microOccurrences.has(occurrenceId) ? 'micro' : 'availability';
}

function secondsWhere(
  allocated: readonly CauseSeconds[],
  input: DowntimeInput,
  keep: (part: CauseSeconds, kind: StopKind) => boolean,
): Dec {
  return sum(
    allocated
      .filter((a) => keep(a, stopKindOf(input, a.event.occurrenceId)))
      .map((a) => a.seconds),
  );
}

/**
 * KPI05 durations: every stop second is charged once (shares), split by schedule class and stop kind, over
 * the calendar window; `downtime_in_schedule` is the stop time inside the schedule, so scheduled time minus
 * it is the run time of scheduled availability (DT-07).
 */
function durationKpis(
  input: DowntimeInput,
  allocated: CauseSeconds[],
): KpiDraft[] {
  const stops = (scheduleClass: string) =>
    secondsWhere(
      allocated,
      input,
      (part, kind) =>
        kind === 'availability' && part.scheduleClass === scheduleClass,
    );
  const total = sum(allocated.map((a) => a.seconds));
  const at = (metric: KpiDraft['metric']) => ({ metric, scope: PERIOD });
  return [
    amountKpi(at('downtime_total'), total, {
      cohort: {
        within: 'period_window',
        external: stops('external').toFixed(),
      },
    }),
    amountKpi(at('downtime_planned'), stops('planned')),
    amountKpi(at('downtime_unplanned'), stops('unplanned')),
    amountKpi(
      at('downtime_maintenance_overrun'),
      secondsWhere(
        allocated,
        input,
        (part, kind) => kind === 'availability' && part.overrun,
      ),
      {
        cohort: {
          meaning:
            'planned stops past their approved window (part of unplanned)',
        },
      },
    ),
    amountKpi(at('downtime_external'), stops('external'), {
      cohort: { within: 'period_window' },
    }),
    amountKpi(
      at('downtime_in_schedule'),
      input.stoppedInSchedule ?? input.scheduled.stopped,
      {
        cohort: {
          within: 'scheduled_time',
          meaning:
            'stop time inside the schedule; reconciles with scheduled availability',
        },
      },
    ),
    amountKpi(at('unknown_time'), stops('unknown'), {
      cohort: { meaning: 'stop time with schedule class unknown' },
    }),
    amountKpi(
      at('microstop_time'),
      secondsWhere(allocated, input, (_part, kind) => kind === 'micro'),
    ),
  ];
}

const inWindow = (time: Date, window: BoundedInterval) =>
  time >= window.start && time < window.end;

/** The occurrences the stop counts take: every one but a recorded twin's derived stop (D-P7-9, final wave 1). */
export function countedOccurrences(input: DowntimeInput): OccurrenceSpan[] {
  const twins = input.twinOccurrences;
  return twins
    ? input.occurrences.filter((o) => !twins.has(o.occurrenceId))
    : [...input.occurrences];
}

/**
 * KPI06 over availability-stop occurrences: `stop_count` = occurrences starting in the window (split
 * fragments never count twice), `carry_in_count` = started earlier and still running into it, and
 * `mean_stop_duration` = full duration of the occurrences ending in the window (cohort labelled; open
 * stops are censored and only counted).
 */
function countKpis(input: DowntimeInput): KpiDraft[] {
  const { window } = input;
  const stops = countedOccurrences(input).filter(
    (o) => stopKindOf(input, o.occurrenceId) === 'availability',
  );
  const started = stops.filter((o) => inWindow(o.start, window));
  const carriedIn = stops.filter(
    (o) => o.start < window.start && (o.end === null || o.end > window.start),
  );
  const completed = stops.filter(
    (o) => o.end !== null && o.end > window.start && o.end <= window.end,
  );
  const durations = completed.map((o) =>
    secondsBetween(o.start.getTime(), (o.end as Date).getTime()),
  );
  const count = (metric: KpiDraft['metric'], n: number) =>
    amountKpi({ metric, scope: PERIOD, unit: 'count' }, new Dec(n));
  return [
    count('stop_count', started.length),
    count('carry_in_count', carriedIn.length),
    ratioKpi(
      { metric: 'mean_stop_duration', scope: PERIOD, unit: 's' },
      {
        numerator: sum(durations),
        denominator: new Dec(completed.length),
        cohort: {
          cohort: 'completed_stops_ending_in_window',
          openCensored: stops.filter((o) => o.end === null).length,
        },
      },
      'no_completed_stops',
    ),
  ];
}

/**
 * SME D15 controllable availability, 01 §19 (T7d.1): run time ÷ (scheduled time − external stop time). Stops classed
 * external (feed, utilities, blocking, derived starvation) leave the base, so they neither lower nor raise it; where
 * they overlap own stops, the external time is what the first-out allocation gives them (P7 review part 2 I2). A
 * supplemental view under its own name; the headline availability keeps external stops.
 */
function controllableKpis(input: DowntimeInput): KpiDraft[] {
  const external = input.externalStopped;
  if (!external) return [];
  const { scheduled } = input;
  return [
    ratioKpi(
      { metric: 'controllable_availability', scope: PERIOD },
      {
        numerator: scheduled.scheduled.minus(scheduled.stopped),
        denominator: scheduled.scheduled.minus(external),
        cohort: {
          denominator: 'scheduled_time_minus_external_stops',
          excludes: 'stops classed external',
        },
      },
      'no_scheduled_time',
    ),
  ];
}

/** Scheduled availability (own denominator: scheduled time) and onstream factor (calendar time). */
function availabilityKpis(input: DowntimeInput, total: Dec): KpiDraft[] {
  const { scheduled, window } = input;
  // D08: unknown time is never available time — it leaves the calendar time of the onstream factor
  const unknown = input.unknownSeconds ?? ZERO;
  const calendar = Dec.max(
    ZERO,
    secondsBetween(window.start.getTime(), window.end.getTime()).minus(unknown),
  );
  return [
    ratioKpi(
      { metric: 'scheduled_availability', scope: PERIOD },
      {
        numerator: scheduled.scheduled.minus(scheduled.stopped),
        denominator: scheduled.scheduled,
        cohort: { denominator: 'scheduled_time' },
      },
      'no_scheduled_time',
    ),
    ...controllableKpis(input),
    ratioKpi(
      { metric: 'onstream_factor', scope: PERIOD },
      {
        // clamped at 0 as the report SQL: unknown time can cover stop time too
        numerator: Dec.max(ZERO, calendar.minus(total)),
        denominator: calendar,
        cohort: { denominator: 'calendar_time' },
      },
      'no_calendar_time',
    ),
  ];
}

/**
 * SME D12: the share of stop time (each second once) whose cause event carries a reason code — the coding-coverage
 * measure behind the shift-end and daily-approval targets. D-P7-4 (D14): micro-stops are not coded by hand, so
 * their time leaves both terms, as the coding gate counts stops only; D-P7-9: neither is derived starvation (it is
 * coded at its origin unit).
 */
function codedKpi(
  allocated: readonly CauseSeconds[],
  input: DowntimeInput,
): KpiDraft {
  const stops = allocated.filter(
    (a) =>
      !a.event.starvedFrom &&
      stopKindOf(input, a.event.occurrenceId) !== 'micro',
  );
  const coded = sum(
    stops.filter((a) => a.event.reasonCodeId !== null).map((a) => a.seconds),
  );
  return ratioKpi(
    { metric: 'coded_downtime_ratio', scope: PERIOD },
    {
      numerator: coded,
      denominator: sum(stops.map((a) => a.seconds)),
      cohort: {
        meaning: 'stop time with a reason code / all stop time',
        excludes: 'micro-stops and derived starvation',
      },
    },
    'no_downtime',
  );
}

/** Period downtime measures of KPI05 / KPI06 plus the allocation the breakdown rows are built from. */
export function downtimeMeasures(input: DowntimeInput): {
  kpis: KpiDraft[];
  allocated: CauseSeconds[];
} {
  const allocated = allocateDowntime(input.events, input.window, input.asOf, {
    rule: input.overlapAllocation,
    starts: occurrenceStarts(input),
  });
  const total = allocated.reduce((s, a) => s.plus(a.seconds), ZERO);
  return {
    kpis: [
      ...durationKpis(input, allocated),
      ...countKpis(input),
      ...availabilityKpis(input, total),
      codedKpi(allocated, input),
    ],
    allocated,
  };
}

/** Fraction × duration of a partial-impact event inside the window (open events measured to `asOf`). */
function equivalentSeconds(
  window: BoundedInterval,
  asOf: Date,
  e: LossEvent,
): Dec {
  const start = Math.max(e.start.getTime(), window.start.getTime());
  const end = Math.min((e.end ?? asOf).getTime(), window.end.getTime());
  if (end <= start) return ZERO;
  return secondsBetween(start, end).mul(new Dec(e.impactFraction ?? 0));
}

/**
 * SME Q5: equivalent downtime — rate lost by partial-impact events expressed as time at the reference
 * rate (fraction × duration inside the window). Kept apart from stopped time (`downtime_total`).
 */
export function equivalentDowntimeKpi(
  window: BoundedInterval,
  asOf: Date,
  partial: readonly LossEvent[],
): KpiDraft {
  const seconds = sum(partial.map((e) => equivalentSeconds(window, asOf, e)));
  return amountKpi({ metric: 'downtime_equivalent', scope: PERIOD }, seconds, {
    cohort: {
      meaning:
        'lost rate of partial-impact events as time at the reference rate',
    },
  });
}

/**
 * Final wave 9 (OD9 for equivalent downtime): the part of `downtime_equivalent` that is derived starvation, per origin
 * unit, as a reason cell with its origin like the stopped time's. A multi-unit report whose scope holds the origin unit
 * takes it off: that unit counts the same rate loss as its own slowdown. A single unit keeps it in its figure.
 */
export function equivalentAtOriginKpis(
  window: BoundedInterval,
  asOf: Date,
  partial: readonly LossEvent[],
): KpiDraft[] {
  const byOrigin = new Map<string, { seconds: Dec; ongoing: boolean }>();
  for (const e of partial) {
    if (!e.starvedFrom) continue;
    const held = byOrigin.get(e.starvedFrom);
    byOrigin.set(e.starvedFrom, {
      seconds: (held?.seconds ?? ZERO).plus(equivalentSeconds(window, asOf, e)),
      ongoing: (held?.ongoing ?? false) || e.end === null,
    });
  }
  return [...byOrigin].map(([unitId, part]) =>
    amountKpi(
      {
        metric: 'downtime_equivalent',
        scope: {
          level: 'breakdown',
          dimension: 'reason',
          key: null,
          origin: {
            kind: 'upstream_starvation',
            unitId,
            ongoing: part.ongoing,
          },
        },
      },
      part.seconds,
    ),
  );
}
