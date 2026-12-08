import { secondsBetween } from '../actuals/decimal';
import { BoundedInterval, union } from '../time/interval-algebra';
import {
  LossEvent,
  PeriodAccountingInput,
  RateVersion,
  Segment,
  SliceInput,
} from './accounting.types';
import { allocateCauses } from './cause-allocator';
import { occurrenceThresholds } from './micro-stop-threshold';
import { cappedDerates } from './derate-cap';
import { occurrenceStarts } from './occurrence-starts';
import { splitByReasons } from './reason-split';
import { IDLE_STOP_EXCLUSION, stopTreatment } from './stop-treatment';
import { eventsOfStream, slicePieces, StreamPiece } from './streams';

/** Downtime events split by their OEE component (D03), the micro-stop rule (D04 / KPI02) and planned-stop policy. */
export interface ClassifiedEvents {
  /** availability stops: occurrence duration ≥ the micro-stop threshold */
  stops: LossEvent[];
  /** micro-stops: shorter occurrences stay in running time and reduce performance */
  microStops: LossEvent[];
  /**
   * stops moved out of scheduled time: planned stops (policy false only; D04 default keeps them in A) and
   * stops coded `idle` (D03, exclusion `idle_stop`)
   */
  excludedStops: LossEvent[];
  /** fractional derates (`slowdown`, impact fraction set) */
  derates: LossEvent[];
  /** grade transitions (LA-08) */
  transitions: LossEvent[];
}

/** An event's interval; a still-open event counts up to `asOf` (the run's instant, ≤ period end). */
export function boundedEvent(
  event: LossEvent,
  asOf: Date,
): BoundedInterval | null {
  const end = event.end ?? asOf;
  return end > event.start ? { start: event.start, end } : null;
}

/** Seconds of the occurrences whose full extent is known (DT-09), measured to `asOf` while open. */
function knownOccurrenceSeconds(
  input: PeriodAccountingInput,
): Map<string, number> {
  return new Map(
    (input.occurrences ?? []).map((o) => {
      const end = (o.end ?? input.asOf).getTime();
      return [o.occurrenceId, Math.max(0, end - o.start.getTime()) / 1000];
    }),
  );
}

/**
 * Downtime that does not stop the unit (SME Q5): `none` = the equipment failed but output held (standby),
 * no production loss; `fractional` = throughput reduced, a rate loss at its fraction (a derate), never
 * stopped time.
 */
const NOT_STOPPING = new Set(['none', 'fractional']);

/** A downtime event that stops the unit (counts as stopped time). */
export function isStoppingDowntime(e: LossEvent): boolean {
  return e.physicalType === 'downtime' && !NOT_STOPPING.has(e.impactMode);
}

/** A downtime or slowdown event that reduces the rate by a fraction (a derate). */
export function isPartialImpact(e: LossEvent): boolean {
  return (
    (e.physicalType === 'slowdown' || e.physicalType === 'downtime') &&
    e.impactMode === 'fractional' &&
    e.impactFraction !== null
  );
}

/** Splits the eligible events by kind; the occurrence's full length decides stop vs micro-stop. */
export function classifyEvents(input: PeriodAccountingInput): ClassifiedEvents {
  const downtime = input.events.filter(isStoppingDowntime);
  const occurrenceSeconds = knownOccurrenceSeconds(input);
  for (const id of new Set(downtime.map((e) => e.occurrenceId))) {
    if (occurrenceSeconds.has(id)) continue;
    const parts = downtime
      .filter((e) => e.occurrenceId === id)
      .flatMap((e) => boundedEvent(e, input.asOf) ?? []);
    const seconds = union(parts).reduce(
      (sum, p) => sum + (p.end.getTime() - p.start.getTime()) / 1000,
      0,
    );
    occurrenceSeconds.set(id, seconds);
  }
  // SME D6: threshold per asset class; trips and functional failures are never micro-stops
  const thresholds = occurrenceThresholds(downtime, input.policy);
  const isMicro = (e: LossEvent) =>
    (occurrenceSeconds.get(e.occurrenceId) ?? 0) <
    (thresholds.get(e.occurrenceId) ?? input.policy.microStopSeconds);
  const excluded = (e: LossEvent) =>
    stopTreatment(e, false) === 'idle' ||
    (!input.policy.plannedStopsInsideScheduleReduceAvailability &&
      e.scheduleClass === 'planned');
  const treated = (treatment: 'stop' | 'micro') => (e: LossEvent) =>
    !excluded(e) && stopTreatment(e, isMicro(e)) === treatment;
  return {
    stops: downtime.filter(treated('stop')),
    microStops: downtime.filter(treated('micro')),
    excludedStops: downtime.filter(excluded),
    derates: input.events.filter(isPartialImpact),
    transitions: input.events.filter(
      (e) => e.physicalType === 'grade_transition',
    ),
  };
}

/** D04: the approved end of a planned stop's window, when it has one (as `downtime-allocation.ts`). */
export function plannedEndOf(event: LossEvent): Date | null {
  return event.scheduleClass === 'planned' ? (event.plannedEnd ?? null) : null;
}

/** D04: the part lies after the planned stop's approved end: the stop's unplanned overrun. */
export function inOverrun(event: LossEvent, part: BoundedInterval): boolean {
  const plannedEnd = plannedEndOf(event);
  return plannedEnd !== null && part.start >= plannedEnd;
}

function rateAt(
  rates: readonly RateVersion[] | null,
  at: Date,
): RateVersion | null {
  if (!rates) return null;
  return (
    rates.find((r) => r.from <= at && (r.to === null || r.to > at)) ?? null
  );
}

function activeIn(
  events: readonly LossEvent[],
  segment: BoundedInterval,
  asOf: Date,
): LossEvent[] {
  return events.filter((e) => {
    const bounded = boundedEvent(e, asOf);
    return (
      !!bounded && bounded.start <= segment.start && bounded.end >= segment.end
    );
  });
}

function boundaries(
  input: PeriodAccountingInput,
  slice: SliceInput,
  events: readonly LossEvent[],
): number[] {
  const { start, end } = slice.window;
  const times = new Set<number>([start.getTime(), end.getTime()]);
  const add = (time: Date | null) => {
    if (time && time > start && time < end) times.add(time.getTime());
  };
  for (const span of input.schedule) {
    add(span.start);
    add(span.end);
  }
  for (const event of events) {
    const bounded = boundedEvent(event, input.asOf);
    add(bounded?.start ?? null);
    add(bounded?.end ?? null);
    add(plannedEndOf(event));
  }
  for (const rate of [
    ...(slice.sustainedRates ?? []),
    ...slice.planningRates,
  ]) {
    add(rate.from);
    add(rate.to);
  }
  return [...times].sort((a, b) => a - b);
}

interface Exclusion {
  kind: string | null;
  /** the idle stop whose time this is (the plan ledger's cause); null for every other exclusion */
  by: LossEvent | null;
}

/**
 * Why a part is out of the schedule, else false: an excluded schedule span (T04: the calendar's spans only, never
 * the stored period flag); an active idle stop names `idle_stop` (T6.2).
 */
function isExcluded(
  input: PeriodAccountingInput,
  part: BoundedInterval,
  excludedStops: readonly LossEvent[],
): Exclusion | false {
  const span = input.schedule.find(
    (s) => s.excluded && s.start <= part.start && s.end >= part.end,
  );
  if (span) return { kind: span.exclusionKind, by: null };
  // D04: only the planned part of a planned stop is excluded; its overrun is a stop
  const active = activeIn(excludedStops, part, input.asOf).filter(
    (e) => !inOverrun(e, part),
  );
  const idle = active.find((e) => stopTreatment(e, false) === 'idle');
  if (idle) return { kind: IDLE_STOP_EXCLUSION, by: idle };
  return active.length > 0 ? { kind: 'planned_stop', by: null } : false;
}

interface WindowContext {
  input: PeriodAccountingInput;
  slice: SliceInput;
  piece: StreamPiece | null;
  classified: ClassifiedEvents;
  /** D01: each occurrence's start, the first-out rank of stops and derates */
  starts: ReadonlyMap<string, Date>;
}

/** One atomic segment: its exclusion, rates, causes and (capped, D07) derates. */
function segmentOf(ctx: WindowContext, part: BoundedInterval): Segment {
  const { input, classified, piece } = ctx;
  const rule = input.policy.overlapAllocation ?? 'equal_share';
  const exclusion = isExcluded(input, part, classified.excludedStops);
  const running = exclusion === false;
  const active = (events: readonly LossEvent[]) =>
    running ? activeIn(events, part, input.asOf) : [];
  const causes = (events: readonly LossEvent[]) =>
    allocateCauses(active(events), input.policy.overlapAllocation, ctx.starts);
  // D04: an excluded planned stop past its approved end stops the unit (unplanned overrun)
  const overrun = classified.excludedStops.filter(
    (e) => stopTreatment(e, false) !== 'idle' && inOverrun(e, part),
  );
  return {
    ...part,
    seconds: secondsBetween(part.start.getTime(), part.end.getTime()),
    excluded: !running,
    exclusionKind: running ? null : exclusion.kind,
    excludedBy: running ? null : exclusion.by,
    sustained: rateAt(ctx.slice.sustainedRates, part.start),
    planning: rateAt(ctx.slice.planningRates, part.start),
    // D-T5: a weighted stop's share is split across its reasons inside the share it received
    stops: splitByReasons(causes([...classified.stops, ...overrun])),
    microStops: splitByReasons(causes(classified.microStops)),
    // D07 / T11.1: the ledger and the KPI read these capped fractions alike
    derates: cappedDerates(active(classified.derates), rule, ctx.starts),
    transitions: causes(classified.transitions),
    ...(piece ? { capacityShare: piece.share, streamId: piece.streamId } : {}),
  };
}

/** Atomic segments of one window of a slice (no streams: the slice window, share 1). */
function segmentWindow(
  input: PeriodAccountingInput,
  slice: SliceInput,
  piece: StreamPiece | null,
): Segment[] {
  const classified = classifyEvents(input);
  const ctx = {
    input,
    slice,
    piece,
    classified,
    starts: occurrenceStarts(input),
  };
  const cutters = [
    ...classified.stops,
    ...classified.microStops,
    ...classified.excludedStops,
    ...classified.derates,
    ...classified.transitions,
  ];
  const points = boundaries(input, slice, cutters);
  return points
    .slice(0, -1)
    .map((from, i) =>
      segmentOf(ctx, { start: new Date(from), end: new Date(points[i + 1]) }),
    );
}

/**
 * Atomic segments of a slice (ACC02): cut at the slice edges, schedule and exclusion edges, stop,
 * micro-stop, derate and grade-transition edges and rate-version changes; each carries its exclusion,
 * rates and causes. With `streamed` and streams configured (SME E6 / LA-10), the slice is segmented per
 * stream run of its product instead: each segment carries the stream's capacity share and only the
 * events of that stream or of the whole unit, so concurrent products never count the unit's capacity
 * twice. The KPI engine segments without streams (unit time, unchanged).
 */
export function segmentSlice(
  input: PeriodAccountingInput,
  slice: SliceInput,
  streamed = false,
): Segment[] {
  const pieces = streamed ? slicePieces(input, slice) : null;
  if (!pieces) return segmentWindow(input, slice, null);
  return pieces
    .flatMap((piece) =>
      segmentWindow(
        { ...input, events: eventsOfStream(input.events, piece.streamId) },
        { ...slice, window: piece.window },
        piece,
      ),
    )
    .sort(
      (a, b) =>
        a.start.getTime() - b.start.getTime() ||
        (a.streamId ?? '').localeCompare(b.streamId ?? ''),
    );
}
