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

/** A published version that has started by `today` (its first production day is on or before it). */
const startedBy = (version: InForceCandidate, today: string) =>
  version.state === 'published' && version.effectiveFrom <= today;

/**
 * The version of each calendar that resolution picks today (`versionOn`): a unit's own calendar takes its highest
 * started version and is in force only while that one has not ended (7.2a, D-P7-2); a site calendar takes the
 * highest version covering today (OD10).
 */
function pickedToday(
  versions: readonly InForceCandidate[],
  todayOf: (siteId: string) => string,
): InForceCandidate[] {
  const best = new Map<string, InForceCandidate>();
  for (const version of versions) {
    const today = todayOf(version.siteId);
    const eligible = version.unitId
      ? startedBy(version, today)
      : coversDay(version, today);
    if (!eligible) continue;
    const key = calendarKey(version);
    const held = best.get(key);
    if (!held || version.version > held.version) best.set(key, version);
  }
  return [...best.values()].filter((version) =>
    coversDay(version, todayOf(version.siteId)),
  );
}

/**
 * Ids of the versions in force today, one per calendar (pages 43–63 X-4, page 52 Ask 52.1), by the resolution rule
 * of `versionOn` (`pickedToday`). `todayOf` gives the production day today at a site (its zone and day start).
 */
export function inForceIds(
  versions: readonly InForceCandidate[],
  todayOf: (siteId: string) => string,
): Set<string> {
  return new Set(pickedToday(versions, todayOf).map((version) => version.id));
}

/**
 * Units that run on their own calendar today (page 52 Ask 52.2): resolution picks one of their own versions
 * (`pickedToday`). Sorted, each unit once.
 */
export function ownCalendarUnitIds(
  versions: readonly InForceCandidate[],
  today: string,
): string[] {
  const units = new Set<string>();
  for (const version of pickedToday(versions, () => today)) {
    if (version.unitId) units.add(version.unitId);
  }
  return [...units].sort();
}

/** True when `higher` is picked on every day `lower` could be (both published, same calendar, higher version). */
function hides(higher: InForceCandidate, lower: InForceCandidate): boolean {
  if (higher.state !== 'published' || higher.version <= lower.version)
    return false;
  if (calendarKey(higher) !== calendarKey(lower)) return false;
  if (higher.effectiveFrom > lower.effectiveFrom) return false;
  // a unit calendar takes its highest started version, ended or not: started first, it is never handed to the lower
  if (lower.unitId) return true;
  if (higher.effectiveTo === null) return true;
  return lower.effectiveTo !== null && higher.effectiveTo >= lower.effectiveTo;
}

/**
 * Published versions that resolution (`versionOn`) never picks again (P4 follow-up 4): a higher published version of
 * the same calendar governs every one of their days — on a unit calendar it started on or before them, on a site
 * calendar its days contain theirs. Read as "Superseded" beside site and unit versions alike; nothing is stored.
 */
export function supersededIds(
  versions: readonly InForceCandidate[],
): Set<string> {
  const published = versions.filter((version) => version.state === 'published');
  return new Set(
    published
      .filter((lower) => published.some((higher) => hides(higher, lower)))
      .map((version) => version.id),
  );
}
