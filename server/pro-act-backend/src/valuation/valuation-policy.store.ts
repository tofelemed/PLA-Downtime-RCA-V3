import { EntityManager } from 'typeorm';
import { parseValuationPolicy } from '../domain/valuation/valuation-policy';
import {
  DefaultBasis,
  ValuationPolicySnapshot,
} from '../domain/valuation/valuation.types';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';

const KIND = 'valuation_basis';

export function snapshotOf(policy: AccountingPolicy): ValuationPolicySnapshot {
  return parseValuationPolicy(policy.body, {
    id: policy.id,
    version: policy.version,
    approved: policy.approvedAt !== null,
  });
}

/**
 * The `valuation_basis` version a valuation applies at an instant (VAL01): the highest **approved**
 * version in force (unit version before tenant version); when none is approved, the highest version in
 * force — which values nothing (`policy_unapproved`) but is still recorded on the run. Null when the plant
 * has no version in force: a read never seeds one (C04, 6.3b); a new plant gets its draft at creation.
 */
export async function resolveValuationPolicy(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string },
  at: Date,
): Promise<AccountingPolicy | null> {
  return manager
    .getRepository(AccountingPolicy)
    .createQueryBuilder('p')
    .where('p.tenantId = :tenantId AND p.policyKind = :kind', {
      tenantId: scope.tenantId,
      kind: KIND,
    })
    .andWhere('(p.unitId = :unitId OR p.unitId IS NULL)', {
      unitId: scope.unitId,
    })
    .andWhere(
      'p.effectiveFrom <= :at AND (p.effectiveTo IS NULL OR p.effectiveTo > :at)',
      { at },
    )
    .orderBy('"p"."approved_at" IS NOT NULL', 'DESC')
    .addOrderBy('"p"."unit_id" IS NULL', 'ASC')
    .addOrderBy('p.version', 'DESC')
    .getOne();
}

const DEFAULT_BASES: readonly DefaultBasis[] = [
  'contribution_margin',
  'standard_cost',
  'economic_impact',
];

/**
 * SME V8 (14 Oct 2026): the management value view the tenant's figures open on — the default basis of
 * the newest approved tenant-wide valuation policy in force (the economic view from version 3);
 * contribution margin while none is approved.
 */
export async function defaultValuationBasis(
  manager: EntityManager,
  tenantId: string,
): Promise<DefaultBasis> {
  const [row] = await manager.query<Array<{ basis: string | null }>>(
    `SELECT "body"->>'defaultBasis' AS "basis" FROM "accounting_policies"
      WHERE "tenant_id" = $1 AND "policy_kind" = 'valuation_basis' AND "scope_key" = 'tenant'
        AND "approved_at" IS NOT NULL AND "effective_from" <= now()
      ORDER BY "version" DESC LIMIT 1`,
    [tenantId],
  );
  const basis = DEFAULT_BASES.find((b) => b === row?.basis);
  return basis ?? 'contribution_margin';
}
