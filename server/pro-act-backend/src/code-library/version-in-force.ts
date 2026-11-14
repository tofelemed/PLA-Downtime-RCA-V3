/**
 * Which version of a versioned record applies now (owner D24, X-4): the server sends an `inForce` mark beside who
 * drafted each version, so the screens never work it out themselves.
 */

/** Whether the half-open validity [from, to) contains `at`. */
export function isInForceAt(from: Date, to: Date | null, at: Date): boolean {
  return (
    from.getTime() <= at.getTime() &&
    (to === null || to.getTime() > at.getTime())
  );
}

/** The fields of a default-mapping version that decide whether it is in force. */
export interface MappingVersionRef {
  id: string;
  ruleKind: string;
  sourceCodeId: string;
  version: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/**
 * The ids of the default-mapping versions in force at `at`: per mapping (kind and reason code) the highest version
 * that has started, provided it has not ended (the same rule as the list's `asOf` filter).
 */
export function mappingVersionsInForce(
  rows: readonly MappingVersionRef[],
  at: Date,
): Set<string> {
  const latest = new Map<string, MappingVersionRef>();
  for (const row of rows) {
    if (row.effectiveFrom.getTime() > at.getTime()) continue;
    const key = `${row.ruleKind}:${row.sourceCodeId}`;
    const held = latest.get(key);
    if (!held || row.version > held.version) latest.set(key, row);
  }
  const ids = new Set<string>();
  for (const row of latest.values()) {
    if (isInForceAt(row.effectiveFrom, row.effectiveTo, at)) ids.add(row.id);
  }
  return ids;
}
