import { Dec, toDec, ZERO } from '../actuals/decimal';
import type {
  CappedDerate,
  LossEvent,
  OverlapAllocation,
} from './accounting.types';

export type { CappedDerate };

/** Line flag of a derate whose fraction was cut so overlapping derates claim at most 100 % (D07). */
export const DERATE_CAPPED = 'derate_capped';

function rankOf(starts: ReadonlyMap<string, Date>) {
  return (a: LossEvent, b: LossEvent) =>
    (starts.get(a.occurrenceId) ?? a.start).getTime() -
      (starts.get(b.occurrenceId) ?? b.start).getTime() ||
    a.occurrenceId.localeCompare(b.occurrenceId) ||
    a.eventId.localeCompare(b.eventId);
}

function firstOut(
  derates: readonly LossEvent[],
  starts: ReadonlyMap<string, Date>,
): CappedDerate[] {
  let used = ZERO;
  return [...derates].sort(rankOf(starts)).map((event) => {
    const asked = toDec(event.impactFraction) ?? ZERO;
    const room = Dec.max(ZERO, new Dec(1).minus(used));
    const fraction = Dec.min(asked, room);
    used = used.plus(fraction);
    return { event, fraction, capped: fraction.lt(asked) };
  });
}

/**
 * The fractions overlapping derates claim in one segment (D07): Σ never above 1. `first_out` serves them by
 * occurrence start (then occurrence id), each taking min(fraction, 1 − Σ earlier); `equal_share` scales every
 * fraction by 1 / Σ when Σ > 1. Under 1 nothing changes.
 */
export function cappedDerates(
  derates: readonly LossEvent[],
  rule: OverlapAllocation,
  starts: ReadonlyMap<string, Date>,
): CappedDerate[] {
  if (rule === 'first_out') return firstOut(derates, starts);
  const fractions = derates.map((e) => toDec(e.impactFraction) ?? ZERO);
  const total = fractions.reduce((sum, f) => sum.plus(f), ZERO);
  const over = total.gt(1);
  return derates.map((event, i) => ({
    event,
    fraction: over ? fractions[i].div(total) : fractions[i],
    capped: over,
  }));
}
