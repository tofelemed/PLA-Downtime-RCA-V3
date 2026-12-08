import { resolveDayStart } from '../time/day-start-resolution';
import { DatedVersion, winsWithin } from './override-in-force';

/** A published calendar version of a plant with its scope (a site calendar or a unit override) and day start. */
export interface ScopedDayStart extends DatedVersion {
  /** `site:<siteId>` for a site calendar, `unit:<unitId>` for a unit override */
  scopeKey: string;
  siteId: string;
  /** null = a site calendar */
  unitId: string | null;
  /** local `HH:mm` */
  dayStart: string;
}

/** The version being written: its scope, span and day start. */
export interface WrittenDayStart {
  scopeKey: string;
  effectiveFrom: string;
  /** exclusive; null = open-ended */
  effectiveTo: string | null;
  dayStart: string;
}

/**
 * Decision 5 (one production day per plant, Task 1.5 fix round 1, T05): the published versions of other scopes
 * (other sites' calendars, unit overrides, the site calendars an override runs beside) that win resolution on
 * some date of the written version's span with another day start. The written version is the highest of its
 * own scope, so that scope's published versions are superseded on the span, not conflicts.
 */
export function dayStartConflicts(
  published: readonly ScopedDayStart[],
  written: WrittenDayStart,
): ScopedDayStart[] {
  const span = { from: written.effectiveFrom, to: written.effectiveTo };
  return published.filter((version) => {
    if (version.scopeKey === written.scopeKey) return false;
    if (version.dayStart === written.dayStart) return false;
    const scope = published.filter((v) => v.scopeKey === version.scopeKey);
    return winsWithin(
      version,
      scope,
      span,
      version.unitId === null ? 'site' : 'unit_override',
    );
  });
}

/**
 * The plant clock over the span (Task 1.5 fix round 1): the default site's version whose day start applies on
 * some date of the span with another day start, resolved as `resolveDayStart` does — including a date before
 * the first version or in a gap, where the plant clock borrows a neighbour's day start. Checked at the span's
 * start and at every version boundary inside it (the resolution only changes there); null when it agrees.
 */
export function plantClockConflict(
  plantVersions: readonly ScopedDayStart[],
  written: WrittenDayStart,
): ScopedDayStart | null {
  if (plantVersions.length === 0) return null;
  const versions = plantVersions.map((v, index) => ({
    calendarVersionId: String(index),
    version: v.version,
    effectiveFrom: v.effectiveFrom,
    effectiveTo: v.effectiveTo,
    dayStart: v.dayStart,
  }));
  const inside = (date: string | null): date is string =>
    date !== null &&
    date > written.effectiveFrom &&
    (written.effectiveTo === null || date < written.effectiveTo);
  const bounds = versions
    .flatMap((v) => [v.effectiveFrom, v.effectiveTo])
    .filter(inside);
  for (const date of [written.effectiveFrom, ...bounds]) {
    const owner = resolveDayStart(versions, date);
    if (owner.dayStart !== written.dayStart) {
      return plantVersions[Number(owner.calendarVersionId)];
    }
  }
  return null;
}
