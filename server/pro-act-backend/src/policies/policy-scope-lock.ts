import { EntityManager } from 'typeorm';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import {
  AccountingPolicy,
  PolicyKind,
} from '../periods/entities/accounting-policy.entity';

/** One version sequence of a policy kind: the plant's (`scopeKey` 'tenant', `unitId` null) or a unit's. */
export interface PolicyScope {
  tenantId: string;
  kind: PolicyKind;
  /** `tenant` or the unit id */
  scopeKey: string;
  unitId: string | null;
}

/** The read of the version in force (stateless: the resolution has no dependencies). */
const POLICIES = new AccountingPoliciesService();

/** The scope of a kind for a unit, or for the whole plant when `unitId` is null. */
export function policyScopeOf(
  tenantId: string,
  kind: PolicyKind,
  unitId: string | null,
): PolicyScope {
  return { tenantId, kind, scopeKey: unitId ?? 'tenant', unitId };
}

/**
 * Serialises drafts and decisions of one scope until the transaction ends. The key is the one the existing writers
 * take (`OeePolicyVersionsService`, loss accounting), so old and new writers of a scope wait for each other.
 */
export async function lockPolicyScope(
  manager: EntityManager,
  scope: PolicyScope,
): Promise<void> {
  await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    `accounting_policies:${scope.tenantId}:${scope.kind}:${scope.scopeKey}`,
  ]);
}

/** The next version number of the scope; call it under `lockPolicyScope`. */
export async function nextPolicyVersion(
  manager: EntityManager,
  scope: PolicyScope,
): Promise<number> {
  const [{ next }] = await manager.query<Array<{ next: number }>>(
    `SELECT coalesce(max("version"), 0) + 1 AS "next" FROM "accounting_policies"
      WHERE "tenant_id" = $1 AND "policy_kind" = $2 AND "scope_key" = $3`,
    [scope.tenantId, scope.kind, scope.scopeKey],
  );
  return next;
}

/** The approved version in force at the instant: the unit's own, else the plant's; null when none (never seeds). */
export function policyInForce(
  manager: EntityManager,
  scope: PolicyScope,
  at: Date,
): Promise<AccountingPolicy | null> {
  return POLICIES.findInForce(
    manager,
    { tenantId: scope.tenantId, unitId: scope.unitId },
    scope.kind,
    at,
  );
}
