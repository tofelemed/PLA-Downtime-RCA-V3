import type { LossEvent } from './accounting.types';

/** The events and known occurrence extents an engine input carries. */
export interface OccurrenceSource {
  events: readonly LossEvent[];
  occurrences?: ReadonlyArray<{
    occurrenceId: string;
    start: Date;
    end?: Date | null;
  }>;
}

/**
 * The start of every occurrence the events name (D01): the occurrence's known full extent, else the earliest
 * start of its events in the input. Derate occurrences are not in the known extents (impact `fractional` is not
 * a stop), so they rank by their in-window events (T11.3).
 */
export function occurrenceStarts(
  input: OccurrenceSource,
): ReadonlyMap<string, Date> {
  const starts = new Map<string, Date>();
  for (const event of input.events) {
    const held = starts.get(event.occurrenceId);
    if (!held || event.start < held)
      starts.set(event.occurrenceId, event.start);
  }
  for (const occurrence of input.occurrences ?? [])
    starts.set(occurrence.occurrenceId, occurrence.start);
  return starts;
}
