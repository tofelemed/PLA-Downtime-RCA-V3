import type { PeriodGrain } from '../cadence/period-grain';
import type { BoundedInterval } from '../time/interval-algebra';

/** The period a declared production loss is matched to (I10): its operational date, shift, grain and window. */
export interface DeclaredPeriodKey {
  localDate: string;
  /** null for a day period */
  shiftName: string | null;
  grain: PeriodGrain;
  window: BoundedInterval;
}

/** What a declared event carries for matching: the production date and shift the OT feed (or the rule) gave it. */
export interface DeclaredEventKey {
  productionDate: string | null;
  shiftName: string | null;
  start: Date;
  end: Date | null;
}

/** `match`: the period's event; `grain_mismatch`: the date's event for the other grain; `other`: not this period's. */
export type DeclaredMatch = 'match' | 'grain_mismatch' | 'other';

/** The event spans exactly the window. */
export function sameWindow(
  event: Pick<DeclaredEventKey, 'start' | 'end'>,
  window: BoundedInterval,
): boolean {
  return (
    event.start.getTime() === window.start.getTime() &&
    event.end?.getTime() === window.end.getTime()
  );
}

/**
 * The event spans a run of the date's periods (`dateWindows` by start): it starts where one starts and ends where the
 * same or a later one ends — a daily total or several shifts.
 */
export function isPeriodUnion(
  event: Pick<DeclaredEventKey, 'start' | 'end'>,
  dateWindows: readonly BoundedInterval[],
): boolean {
  const end = event.end?.getTime();
  if (end === undefined) return false;
  const first = dateWindows.findIndex(
    (w) => w.start.getTime() === event.start.getTime(),
  );
  if (first < 0) return false;
  return dateWindows.slice(first).some((w) => w.end.getTime() === end);
}

/**
 * Whether a declared event is the period's (I10): by unit (the caller's), production date and shift, never by window.
 * A day period takes the date's event without a shift, or one spanning exactly its window; a shift period takes the
 * event of its shift, or one without a shift spanning exactly its window. An event without a shift spanning a run of
 * the date's periods is a daily total under shift grain (`grain_mismatch`), as is a shift event on a day period.
 */
export function declaredMatch(
  event: DeclaredEventKey,
  period: DeclaredPeriodKey,
  dateWindows: readonly BoundedInterval[],
): DeclaredMatch {
  if (event.productionDate !== period.localDate) return 'other';
  if (period.grain === 'day') {
    return event.shiftName === null || sameWindow(event, period.window)
      ? 'match'
      : 'grain_mismatch';
  }
  if (event.shiftName === period.shiftName) return 'match';
  if (event.shiftName !== null) return 'other';
  if (sameWindow(event, period.window)) return 'match';
  return isPeriodUnion(event, dateWindows) ? 'grain_mismatch' : 'other';
}
