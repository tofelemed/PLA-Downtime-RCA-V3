import { Dec, ZERO } from '../actuals/decimal';
import type { LossEvent, Segment } from '../accounting/accounting.types';
import type { StateSegment } from '../reliability/unit-state';
import { timeTerms, TimeTerms } from './ideal-time';
import { netOfUnknown, unknownSecondsOf } from './unknown-time';

/** The unit's state timeline; null = no state mapping (U = 0, terms unchanged). */
export type Timeline = readonly StateSegment[] | null;

export interface KnownTimeTerms {
  time: TimeTerms;
  /** unknown state seconds inside the segments' scheduled time */
  unknown: Dec;
}

/** S and D of segments (2.5 segmentation), net of the unknown state time inside them when a timeline is present (D08). */
export function knownTimeTerms(
  segments: readonly Segment[],
  derateComponent: 'performance' | 'availability',
  timeline: Timeline,
): KnownTimeTerms {
  const time = timeTerms(segments, derateComponent);
  if (!timeline) return { time, unknown: ZERO };
  const unknown = unknownSecondsOf(timeline, segments);
  return { time: netOfUnknown(time, unknown), unknown };
}

/**
 * O5: the unit's recorded events — without the derived starvation stops (`starvedFrom`). Downtime durations and
 * counts, breakdowns, MTBF / MTTR, scheduled / controllable availability and the onstream factor use them until
 * P7 7.7; OEE availability takes every event.
 */
export function recordedEvents(input: {
  accounting: { events: readonly LossEvent[] };
}): readonly LossEvent[] {
  return input.accounting.events.filter((e) => !e.starvedFrom);
}
