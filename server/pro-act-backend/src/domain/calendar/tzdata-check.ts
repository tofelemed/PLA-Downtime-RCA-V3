import { isValidTimeZone } from './zone-timeline';

/** Iran abolished DST in 2022: older tz data shifts every summer shift of an Iranian plant by an hour. */
const MIN_TZDATA = '2022b';

/**
 * LA-13: shift instances, period windows and plant days are built from the runtime's ICU time-zone data. The
 * processes report at start-up every zone in use (the plants' zones) the data does not know, and data older
 * than 2022b. tz release names (`2024a`) order as text; an unknown version is not reported.
 */
export function tzdataProblems(
  zonesInUse: readonly string[],
  tzVersion: string | undefined = process.versions.tz,
): string[] {
  const problems = [...new Set(zonesInUse)]
    .filter((zone) => !isValidTimeZone(zone))
    .map(
      (zone) =>
        `time zone "${zone}" is in use by a plant but unknown to the runtime's time-zone data`,
    );
  if (tzVersion !== undefined && tzVersion < MIN_TZDATA) {
    problems.push(
      `the runtime's time-zone data is ${tzVersion}, older than ${MIN_TZDATA} (Iran abolished DST in 2022)`,
    );
  }
  return problems;
}
