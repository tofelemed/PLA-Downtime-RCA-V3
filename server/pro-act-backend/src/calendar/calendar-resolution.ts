import { CalendarDefinition } from '../domain/calendar/calendar.types';
import {
  datesInRange,
  normalizeTime,
  wallOfDate,
} from '../domain/calendar/wall-clock';
import { CalendarVersion } from './entities/calendar-version.entity';

/** What resolution needs of a published version. */
export type ResolvableVersion = Pick<
  CalendarVersion,
  'id' | 'unitId' | 'version' | 'effectiveFrom' | 'effectiveTo'
>;

/** Consecutive operational dates governed by one version. */
export interface VersionRun<V extends ResolvableVersion> {
  version: V;
  from: string;
  to: string;
}

/**
 * Version in force for a unit on an operational date (CAL01: unit calendars inherit with effective-dated
 * overrides). The unit's own published versions follow D-P7-2 (7.2a, T09): of those that have started
 * (`effective_from <= date`) the highest version wins, and it applies while the date is before its `effective_to`;
 * once it ends the unit follows the site calendar again, so a newer version with an end date ends the override.
 * The site calendar keeps its rule (OD10): the highest version whose `[effective_from, effective_to)` contains the
 * date. None = no shifts that day. The day-start guard reads the same rule (`winsWithin`, `unit_override`).
 */
export function versionOn<V extends ResolvableVersion>(
  versions: readonly V[],
  unitId: string,
  date: string,
): V | null {
  const day = wallOfDate(date);
  const started = (v: V) => wallOfDate(v.effectiveFrom) <= day;
  const notEnded = (v: V) =>
    v.effectiveTo === null || day < wallOfDate(v.effectiveTo);
  const pick = (candidates: V[]): V | null =>
    candidates.reduce<V | null>(
      (best, v) => (best === null || v.version > best.version ? v : best),
      null,
    );
  const override = pick(
    versions.filter((v) => v.unitId === unitId && started(v)),
  );
  if (override && notEnded(override)) return override;
  return pick(
    versions.filter((v) => v.unitId === null && started(v) && notEnded(v)),
  );
}

/** Dates `[from, to]` grouped into runs of the version in force (dates with none are skipped). */
export function versionRuns<V extends ResolvableVersion>(
  versions: readonly V[],
  unitId: string,
  range: { from: string; to: string },
): Array<VersionRun<V>> {
  const runs: Array<VersionRun<V>> = [];
  let previous: string | null = null;
  for (const date of datesInRange(range.from, range.to)) {
    const version = versionOn(versions, unitId, date);
    const last = runs[runs.length - 1];
    if (
      version &&
      last &&
      last.version.id === version.id &&
      last.to === previous
    ) {
      last.to = date;
    } else if (version) {
      runs.push({ version, from: date, to: date });
    }
    previous = date;
  }
  return runs;
}

/** The generator's view of a stored version, in the plant zone (a version stores none, P8 8.2c). */
export function definitionOf(
  version: Pick<
    CalendarVersion,
    | 'operationalDayStart'
    | 'shiftTemplates'
    | 'workingIntervals'
    | 'holidays'
    | 'exclusions'
  >,
  plantZone: string,
): CalendarDefinition {
  return {
    timezone: plantZone,
    operationalDayStart: normalizeTime(version.operationalDayStart),
    shiftTemplates: version.shiftTemplates,
    workingIntervals: version.workingIntervals ?? [],
    holidays: version.holidays ?? [],
    exclusions: version.exclusions ?? [],
  };
}
