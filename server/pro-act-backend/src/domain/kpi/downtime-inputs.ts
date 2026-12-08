import {
  PeriodAccountingInput,
  SliceInput,
} from '../accounting/accounting.types';
import {
  classifyEvents,
  isStoppingDowntime,
  segmentSlice,
} from '../accounting/segmentation';
import { BoundedInterval } from '../time/interval-algebra';
import { DowntimeInput, OccurrenceSpan } from './downtime-measures';
import { TimeTerms } from './ideal-time';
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

/** S and D counting every stop inside the schedule (scheduled availability is not policy-dependent). */
function scheduledTerms(
  input: PeriodAccountingInput,
  window: BoundedInterval,
  timeline: Timeline,
): TimeTerms {
  const everyStop = {
    ...input,
    policy: {
      ...input.policy,
      plannedStopsInsideScheduleReduceAvailability: true,
    },
  };
  return knownTimeTerms(
    segmentSlice(everyStop, periodSlice(window)),
    input.policy.derateComponent,
    timeline,
  ).time;
}

/**
 * SME D15: S and D counting every stop inside the schedule except stops classed external (feed, utilities,
 * blocking, derived starvation); the difference to `scheduledTerms` is the external stop time.
 */
function controllableTerms(
  input: PeriodAccountingInput,
  window: BoundedInterval,
  timeline: Timeline,
): TimeTerms {
  return scheduledTerms(
    {
      ...input,
      events: input.events.filter((e) => e.scheduleClass !== 'external'),
    },
    window,
    timeline,
  );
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
 * D-P7-9 (7.7d, ends O5): the downtime analysis input from every stopping event of the run — the unit's recorded stops
 * and the derived starvation stops — with the derived full-stop occurrences in the stop count; availability terms net
 * of unknown time (D08).
 */
export function downtimeInputOf(
  input: DowntimeSource,
  timeline: Timeline,
  period: KnownTimeTerms,
): DowntimeInput {
  const accounting = input.accounting;
  const window = accounting.window;
  const classified = classifyEvents(accounting);
  return {
    window,
    asOf: accounting.asOf,
    events: accounting.events.filter(isStoppingDowntime),
    microOccurrences: new Set(classified.microStops.map((e) => e.occurrenceId)),
    occurrences: [
      ...stoppingOccurrences(input),
      ...derivedStopOccurrences(accounting),
    ],
    scheduled: scheduledTerms(accounting, window, timeline),
    stoppedInSchedule: scheduledTerms(accounting, window, null).stopped,
    controllable: controllableTerms(accounting, window, timeline),
    overlapAllocation: accounting.policy.overlapAllocation,
    unknownSeconds: period.unknown,
  };
}
