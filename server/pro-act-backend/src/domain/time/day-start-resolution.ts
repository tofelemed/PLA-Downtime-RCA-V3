import { PlantClockError } from './plant-clock-error';

/** The day start of one published site calendar version (owner #5: the version in force owns the day start). */
export interface DayStartVersion {
  calendarVersionId: string;
  version: number;
  /** first operational date (`YYYY-MM-DD`) */
  effectiveFrom: string;
  /** first operational date after the version (exclusive); null = open-ended */
  effectiveTo: string | null;
  /** local `HH:mm` at which the production day starts */
  dayStart: string;
}

const highestVersion = (
  versions: readonly DayStartVersion[],
): DayStartVersion =>
  versions.reduce((best, candidate) =>
    candidate.version > best.version ? candidate : best,
  );

const covers = (version: DayStartVersion, date: string): boolean =>
  version.effectiveFrom <= date &&
  (version.effectiveTo === null || date < version.effectiveTo);

/** The versions whose `effectiveFrom` is the latest (`pick = 'latest'`) or earliest of `versions`. */
function atEdge(
  versions: readonly DayStartVersion[],
  pick: 'latest' | 'earliest',
): DayStartVersion[] {
  const dates = versions.map((version) => version.effectiveFrom).sort();
  const edge = pick === 'latest' ? dates[dates.length - 1] : dates[0];
  return versions.filter((version) => version.effectiveFrom === edge);
}

/**
 * The version whose day start applies on operational date `date` (dates compare as `YYYY-MM-DD` text): the
 * highest version covering it; else, in a gap or after the last version, the highest version of the latest
 * one that started before; else, before the first version, the highest version of the earliest one. The SQL
 * function `plant_day_start_on` resolves the same way. No version → `NO_PUBLISHED_CALENDAR`.
 */
export function resolveDayStart(
  versions: readonly DayStartVersion[],
  date: string,
): DayStartVersion {
  if (versions.length === 0) {
    throw new PlantClockError(
      'NO_PUBLISHED_CALENDAR',
      'the plant has no published site calendar, so it has no production day',
    );
  }
  const covering = versions.filter((version) => covers(version, date));
  if (covering.length > 0) return highestVersion(covering);
  const earlier = versions.filter((version) => version.effectiveFrom <= date);
  if (earlier.length > 0) return highestVersion(atEdge(earlier, 'latest'));
  return highestVersion(atEdge(versions, 'earliest'));
}
