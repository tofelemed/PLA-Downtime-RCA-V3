import { EntityManager } from 'typeorm';
import { SourceAuthorityPolicy } from '../domain/actuals/period/period-actuals.types';
import { policyBodiesInForce } from './policy-bodies-in-force';
import { parseSourceAuthority } from './policy-bodies';

/** The tenant's units and the parsed approved `source_authority` body in force for each (where one parses). */
export interface UnitSourceAuthorities {
  unitIds: string[];
  policies: Map<string, SourceAuthorityPolicy>;
}

function parsedOrNone(body: unknown): SourceAuthorityPolicy | null {
  if (body === undefined) return null;
  try {
    return parseSourceAuthority(body);
  } catch {
    // a body the engine cannot read sets no window: the unit gets the default (T13b.1)
    return null;
  }
}

/**
 * Bulk read for the period sweep (5.13b): one statement for the units, one for the approved versions in
 * force at `at` (unit override, else tenant-wide). Never the per-unit `current()`, which answers 422
 * `POLICY_NOT_APPROVED` when nothing is approved.
 */
export async function sourceAuthoritiesInForce(
  manager: EntityManager,
  tenantId: string,
  at: Date,
): Promise<UnitSourceAuthorities> {
  const rows: Array<{ id: string }> = await manager.query(
    `SELECT "id" FROM "units" WHERE "tenant_id" = $1`,
    [tenantId],
  );
  const unitIds = rows.map((row) => row.id);
  const bodies = await policyBodiesInForce(
    manager,
    'source_authority',
    unitIds.map((unitId) => ({ tenantId, unitId, at })),
  );
  const policies = new Map<string, SourceAuthorityPolicy>();
  unitIds.forEach((unitId, index) => {
    const policy = parsedOrNone(bodies[index]);
    if (policy) policies.set(unitId, policy);
  });
  return { unitIds, policies };
}
