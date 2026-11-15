/** What the standing of a `valuation_basis` version needs of it (and of the other versions of its plant). */
export interface PolicyVersionRow {
  id: string;
  version: number;
  /** null = tenant-wide (the plant's own version) */
  unitId: string | null;
  approved: boolean;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/** A version's place among the plant's versions, for display only (UI review 55.1, owner D28). */
export interface PolicyStanding {
  /** the version valuation applies now: the highest approved version of its scope whose validity contains now */
  inForce: boolean;
  /** where its use ends: the next approved version's start, else its stored end; null = open-ended */
  validUntil: Date | null;
}

const time = (value: Date | null) => (value ? value.getTime() : Infinity);
const earliest = (values: ReadonlyArray<Date | null>) =>
  values.reduce<Date | null>((min, v) => (time(v) < time(min) ? v : min), null);

/** The resolver's rule (`resolveValuationPolicy`): approved, started, not ended; the highest version wins. */
function inForceId(
  rows: readonly PolicyVersionRow[],
  now: Date,
): string | null {
  const applicable = rows.filter(
    (r) =>
      r.approved &&
      r.effectiveFrom.getTime() <= now.getTime() &&
      now.getTime() < time(r.effectiveTo),
  );
  const highest = applicable.sort((a, b) => b.version - a.version)[0];
  return highest?.id ?? null;
}

/**
 * The end of an approved version's use: the earliest start of a higher approved version of its scope (one starting
 * after now for the version in force), capped by its stored end and never before its own start (an empty window).
 */
function validUntilOf(
  row: PolicyVersionRow,
  scope: readonly PolicyVersionRow[],
  current: boolean,
  now: Date,
): Date | null {
  if (!row.approved) return row.effectiveTo;
  const after = current ? now.getTime() : -Infinity;
  const starts = scope
    .filter(
      (r) =>
        r.approved &&
        r.version > row.version &&
        r.effectiveFrom.getTime() > after,
    )
    .map((r) => r.effectiveFrom);
  const end = earliest([...starts, row.effectiveTo]);
  return end && end.getTime() < row.effectiveFrom.getTime()
    ? row.effectiveFrom
    : end;
}

/**
 * The standing of each version (UI review 55.1, owner D28). Approving a valuation policy version never ends its
 * predecessor (stored windows stay open), and valuation applies the highest approved version that has started
 * (`valuation-policy.store.ts`), so "in force" and the end of a version's use are read across the versions of one
 * scope (the plant, or one unit) instead of from each stored window alone. Stored rows are never rewritten.
 */
export function policyStandings(
  rows: readonly PolicyVersionRow[],
  now: Date,
): Map<string, PolicyStanding> {
  const scopes = new Map<string, PolicyVersionRow[]>();
  for (const row of rows) {
    const key = row.unitId ?? '';
    scopes.set(key, [...(scopes.get(key) ?? []), row]);
  }
  const standings = new Map<string, PolicyStanding>();
  for (const scope of scopes.values()) {
    const current = inForceId(scope, now);
    for (const row of scope) {
      const inForce = row.id === current;
      standings.set(row.id, {
        inForce,
        validUntil: validUntilOf(row, scope, inForce, now),
      });
    }
  }
  return standings;
}
