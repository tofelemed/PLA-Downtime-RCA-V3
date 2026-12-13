import { EntityManager } from 'typeorm';
import { Backdate } from '../periods/policy-backdate';
import {
  BackdateScope,
  effectiveFromOf,
} from '../periods/policy-backdate.guard';

/** The plant's beginning: the instant the first approved version of a rule applies from (the epoch the seeds use). */
export const PLANT_BEGINNING = new Date(0);

/**
 * When a version takes effect once approved (owner, 11 Dec 2026): the plant's first approved version of a kind from the
 * plant's beginning, so no date of the plant is without the rule; every later one from now, or from the commissioning
 * backdate it was drafted with. A date the author typed is kept, first version or not. Call it under the scope's lock (a unit's also under the plant's).
 * `valuation_basis` does not use it: its author always states the date, and money already calculated reads it.
 */
export async function policyStart(
  manager: EntityManager,
  scope: BackdateScope,
  backdate: Backdate | null,
  now: Date,
): Promise<Date> {
  if (!backdate && (await isFirstVersion(manager, scope))) {
    return PLANT_BEGINNING;
  }
  return effectiveFromOf(manager, scope, backdate, now);
}

/** True when `at` is the start a first version gets. */
export const isPlantBeginning = (at: Date): boolean =>
  at.getTime() === PLANT_BEGINNING.getTime();

/**
 * No approved version of the kind in the scope and, for a unit, none for the whole plant either: a unit's own first
 * version never replaces the plant's rule on past dates.
 */
async function isFirstVersion(
  manager: EntityManager,
  scope: BackdateScope,
): Promise<boolean> {
  const rows = await manager.query<unknown[]>(
    `SELECT 1 FROM "accounting_policies"
      WHERE "tenant_id" = $1 AND "policy_kind" = $2 AND "scope_key" IN ($3, 'tenant')
        AND "approved_at" IS NOT NULL
      LIMIT 1`,
    [scope.tenantId, scope.kind, scope.scopeKey],
  );
  return rows.length === 0;
}
