/** What the in-force rule needs of a version. */
export interface InForceRow {
  state: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/**
 * The version that applies now (pages 43–63 X-4, page 53 Ask 53.1): an approved version whose half-open validity
 * `[effectiveFrom, effectiveTo)` contains `now`. Approved versions of one family never overlap (approval refuses it,
 * and the exclusion constraint backs it up), so at most one version per family is in force.
 */
export function versionInForce(row: InForceRow, now: Date): boolean {
  if (row.state !== 'approved') return false;
  if (row.effectiveFrom.getTime() > now.getTime()) return false;
  return row.effectiveTo === null || now.getTime() < row.effectiveTo.getTime();
}
