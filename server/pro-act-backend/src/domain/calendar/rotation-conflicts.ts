import { CrewRotationInput, rotationShiftOn } from './crew-rotation';
import { addDays, daysBetween, wallOfDate } from './wall-clock';

/** One date and shift two crews' rotations both put their crew on. */
export interface RotationClash {
  localDate: string;
  shiftName: string;
}

/** Longest stretch searched for a clash: about ten years (D-P7-2). */
export const ROTATION_CLASH_LIMIT_DAYS = 3660;
const MAX_CLASHES = 5;

/**
 * Dates on which rotations `a` and `b` (of two crews) put their crews on the same shift (D-P7-2, T10). Both
 * rotations repeat from the start of their common dates, so lcm(cycle lengths) days from there hold every
 * clash there will ever be; the search is capped at `limitDays` and at the common end. First 5 clashes.
 */
export function rotationClashes(
  a: CrewRotationInput,
  b: CrewRotationInput,
  limitDays = ROTATION_CLASH_LIMIT_DAYS,
): RotationClash[] {
  const start = later(a.effectiveFrom, b.effectiveFrom);
  const end = earlierEnd(a.effectiveTo, b.effectiveTo);
  const common = end === null ? Infinity : daysBetween(start, end);
  const period = lcm(a.pattern.cycle.length, b.pattern.cycle.length);
  const days = Math.min(common, period, limitDays);
  const clashes: RotationClash[] = [];
  for (let i = 0; i < days && clashes.length < MAX_CLASHES; i += 1) {
    const localDate = addDays(start, i);
    const shiftName = rotationShiftOn(a, localDate);
    if (shiftName !== null && shiftName === rotationShiftOn(b, localDate)) {
      clashes.push({ localDate, shiftName });
    }
  }
  return clashes;
}

/** Two rotations of one crew whose dates overlap (half-open, `null` = no end). */
export function rotationDatesOverlap(
  a: Pick<CrewRotationInput, 'effectiveFrom' | 'effectiveTo'>,
  b: Pick<CrewRotationInput, 'effectiveFrom' | 'effectiveTo'>,
): boolean {
  const end = earlierEnd(a.effectiveTo, b.effectiveTo);
  return (
    end === null ||
    wallOfDate(later(a.effectiveFrom, b.effectiveFrom)) < wallOfDate(end)
  );
}

/**
 * A rotation has started once its first date is the plant's operational date today or earlier (D-P7-2).
 * `today` null = the plant has no production day yet (no site calendar): nothing has started.
 */
export function rotationStarted(
  effectiveFrom: string,
  today: string | null,
): boolean {
  return today !== null && wallOfDate(effectiveFrom) <= wallOfDate(today);
}

function later(x: string, y: string): string {
  return wallOfDate(x) >= wallOfDate(y) ? x : y;
}

function earlierEnd(x: string | null, y: string | null): string | null {
  if (x === null) return y;
  if (y === null) return x;
  return wallOfDate(x) <= wallOfDate(y) ? x : y;
}

function lcm(x: number, y: number): number {
  return (x / gcd(x, y)) * y;
}

function gcd(x: number, y: number): number {
  return y === 0 ? x : gcd(y, x % y);
}
