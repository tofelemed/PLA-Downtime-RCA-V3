import { IANAZone } from 'luxon';
import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  msOfTime,
  wallOfDate,
} from '../calendar/wall-clock';
import { isValidTimeZone } from '../calendar/zone-timeline';

/** The offsets (minutes) a wall time can take in `zone`: the one a day before and the one a day after. */
function candidateOffsets(zone: IANAZone, wall: number): number[] {
  const before = zone.offset(wall - MS_PER_DAY);
  const after = zone.offset(wall + MS_PER_DAY);
  return before === after ? [before] : [before, after];
}

/** The UTC instants at which the wall clock of `zone` shows `wall` (none in a gap, two in a fall-back hour). */
function occurrences(zone: IANAZone, wall: number): number[] {
  return candidateOffsets(zone, wall)
    .map((offset) => ({ offset, utc: wall - offset * MS_PER_MINUTE }))
    .filter(({ offset, utc }) => zone.offset(utc) === offset)
    .map(({ utc }) => utc);
}

function ianaZone(zone: string): IANAZone {
  if (!isValidTimeZone(zone)) {
    throw new RangeError(`unknown IANA time zone ${zone}`);
  }
  return IANAZone.create(zone);
}

/**
 * The UTC instant of the wall time `date` + `time` in `zone`, resolved as Postgres resolves
 * `(date + time) AT TIME ZONE zone`: a wall time that occurs twice (a fall-back hour) is the later
 * occurrence (the offset after the transition); one in a spring-forward gap takes the offset before the
 * transition, so it lands after the gap. Never depends on today's offset.
 */
export function wallInstant(date: string, time: string, zone: string): Date {
  const iana = ianaZone(zone);
  const wall = wallOfDate(date) + msOfTime(time);
  const found = occurrences(iana, wall);
  if (found.length > 0) return new Date(Math.max(...found));
  const before = iana.offset(wall - MS_PER_DAY);
  return new Date(wall - before * MS_PER_MINUTE);
}

/** Whether the wall clock of `zone` never shows `date` + `time` (the time falls in a spring-forward gap). */
export function isWallTimeMissing(
  date: string,
  time: string,
  zone: string,
): boolean {
  const wall = wallOfDate(date) + msOfTime(time);
  return occurrences(ianaZone(zone), wall).length === 0;
}
