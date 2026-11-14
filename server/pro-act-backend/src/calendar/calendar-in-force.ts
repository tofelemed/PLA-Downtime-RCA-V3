/** What the in-force rule needs of a stored version. */
export interface InForceCandidate {
  id: string;
  siteId: string;
  unitId: string | null;
  state: string;
  version: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

/** One calendar: a unit's own calendar, or the site calendar (unit id null). */
const calendarKey = (version: Pick<InForceCandidate, 'siteId' | 'unitId'>) =>
  version.unitId ? `unit:${version.unitId}` : `site:${version.siteId}`;

/** A published version whose production days `[effectiveFrom, effectiveTo)` contain `today`. */
export function coversDay(version: InForceCandidate, today: string): boolean {
  if (version.state !== 'published') return false;
  if (version.effectiveFrom > today) return false;
  return version.effectiveTo === null || today < version.effectiveTo;
}

/**
 * Ids of the versions in force today, one per calendar (pages 43–63 X-4, page 52 Ask 52.1): of each calendar's
 * published versions whose validity contains the site's production day today, the highest version wins (the
 * resolution rule of `versionOn`). `todayOf` gives the production day today at a site (its zone and day start).
 */
export function inForceIds(
  versions: readonly InForceCandidate[],
  todayOf: (siteId: string) => string,
): Set<string> {
  const best = new Map<string, InForceCandidate>();
  for (const version of versions) {
    if (!coversDay(version, todayOf(version.siteId))) continue;
    const key = calendarKey(version);
    const held = best.get(key);
    if (!held || version.version > held.version) best.set(key, version);
  }
  return new Set([...best.values()].map((version) => version.id));
}

/**
 * Units that run on their own calendar today (page 52 Ask 52.2): a published own-calendar version covers the
 * site's production day today. Sorted, each unit once.
 */
export function ownCalendarUnitIds(
  versions: readonly InForceCandidate[],
  today: string,
): string[] {
  const units = new Set<string>();
  for (const version of versions) {
    if (version.unitId && coversDay(version, today)) units.add(version.unitId);
  }
  return [...units].sort();
}
