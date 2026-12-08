import {
  PeriodAccountingInput,
  SliceInput,
} from '../accounting/accounting.types';
import {
  classifyEvents,
  isStoppingDowntime,
  segmentSlice,
} from '../accounting/segmentation';
import { Dec } from '../actuals/decimal';
import { BoundedInterval } from '../time/interval-algebra';
import { DowntimeInput, OccurrenceSpan } from './downtime-measures';
import { externalStoppedSeconds } from './ideal-time';
import { KnownTimeTerms, knownTimeTerms, Timeline } from './known-time';

/** What the downtime analysis reads: the run's accounting input (derived stops included) and the KPI occurrences. */
export interface DowntimeSource {
  accounting: PeriodAccountingInput;
  /** downtime occurrences of the unit touching the window, full extent */
  occurrences: readonly OccurrenceSpan[];
}

/** The whole window as one slice without rates (period-level time terms). */
export function periodSlice(window: BoundedInterval): SliceInput {
  return {
    sliceId: 'period',
    window,
    uom: null,
    sustainedRates: null,
    planningRates: [],
    target: null,
    actuals: null,
    concurrent: false,
  };
}

/** The period's segments counting every stop inside the schedule (scheduled availability is not policy-dependent). */
function scheduledSegments(
  input: PeriodAccountingInput,
  window: BoundedInterval,
) {
  const everyStop = {
    ...input,
    policy: {
      ...input.policy,
      plannedStopsInsideScheduleReduceAvailability: true,
    },
  };
  return segmentSlice(everyStop, periodSlice(window));
}

/**
 * S and D of the scheduled view (net of unknown time with a timeline, D08), the stop seconds inside the schedule
 * before that netting (O3) and the external stop time inside the schedule (SME D15, 01 §19): the stopped time the
 * segments' first-out allocation charges to stops classed external (feed, utilities, blocking, derived starvation),
 * as `downtime_external` (P7 review part 2 I2), at most the stopped time.
 */
function scheduledViews(
  input: PeriodAccountingInput,
  window: BoundedInterval,
  timeline: Timeline,
) {
  const segments = scheduledSegments(input, window);
  const derateComponent = input.policy.derateComponent;
  const scheduled = knownTimeTerms(segments, derateComponent, timeline).time;
  const external = externalStoppedSeconds(segments, derateComponent);
  return {
    scheduled,
    stoppedInSchedule: knownTimeTerms(segments, derateComponent, null).time
      .stopped,
    externalStopped: Dec.min(scheduled.stopped, external),
  };
}

/** Occurrences of stops only: those seen in the window only through no-impact or partial events drop out (SME Q5). */
function stoppingOccurrences(input: DowntimeSource): OccurrenceSpan[] {
  const downtime = input.accounting.events.filter(
    (e) => e.physicalType === 'downtime',
  );
  const stopping = new Set(
    downtime.filter(isStoppingDowntime).map((e) => e.occurrenceId),
  );
  const notStopping = new Set(
    downtime
      .filter((e) => !isStoppingDowntime(e))
      .map((e) => e.occurrenceId)
      .filter((id) => !stopping.has(id)),
  );
  return input.occurrences.filter((o) => !notStopping.has(o.occurrenceId));
}

/**
 * D-P7-9 (T7d.3): the occurrence spans of derived full stops (OD4: onset at the unit to the end there; open while
 * the upstream stop is open). Fractional derived pieces are never stops: they count as equivalent downtime only.
 */
function derivedStopOccurrences(
  accounting: PeriodAccountingInput,
): OccurrenceSpan[] {
  const ids = new Set(
    accounting.events
      .filter((e) => e.starvedFrom && isStoppingDowntime(e))
      .map((e) => e.occurrenceId),
  );
  return (accounting.occurrences ?? []).filter((o) => ids.has(o.occurrenceId));
}

/**
 * D-P7-9 (final wave 1): a derived full stop whose whole span lies inside one of the unit's own recorded stops is that
 * stop seen twice (a twin of the starvation recorded at the unit): it is counted once, as the recorded stop. A derived
 * stop only overlapping a recorded one stays a stop of its own, as two overlapping recorded stops do.
 */
function twinsOf(
  derived: readonly OccurrenceSpan[],
  recorded: readonly OccurrenceSpan[],
): Set<string> {
  const covers = (r: OccurrenceSpan, o: OccurrenceSpan) =>
    r.start <= o.start &&
    (r.end === null || (o.end !== null && o.end <= r.end));
  return new Set(
    derived
      .filter((o) => recorded.some((r) => covers(r, o)))
      .map((o) => o.occurrenceId),
  );
}

/**
 * D-P7-9 (7.7d, ends O5): the downtime analysis input from every stopping event of the run — the unit's recorded stops
 * and the derived starvation stops — with the derived full-stop occurrences in the stop count (a recorded twin's
 * derived stop once, final wave 1); availability terms net of unknown time (D08).
 */
export function downtimeInputOf(
  input: DowntimeSource,
  timeline: Timeline,
  period: KnownTimeTerms,
): DowntimeInput {
  const accounting = input.accounting;
  const window = accounting.window;
  const classified = classifyEvents(accounting);
  const recorded = stoppingOccurrences(input);
  const derived = derivedStopOccurrences(accounting);
  return {
    window,
    asOf: accounting.asOf,
    events: accounting.events.filter(isStoppingDowntime),
    microOccurrences: new Set(classified.microStops.map((e) => e.occurrenceId)),
    occurrences: [...recorded, ...derived],
    twinOccurrences: twinsOf(derived, recorded),
    ...scheduledViews(accounting, window, timeline),
    overlapAllocation: accounting.policy.overlapAllocation,
    unknownSeconds: period.unknown,
  };
}
