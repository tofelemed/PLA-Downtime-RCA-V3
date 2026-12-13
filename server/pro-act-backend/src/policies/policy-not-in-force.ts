import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { isValidTimeZone } from '../domain/calendar/zone-timeline';
import { PolicyKind } from '../periods/entities/accounting-policy.entity';
import { policyNotApproved } from './policy-errors';

export interface PolicyMiss {
  tenantId: string;
  /** null = the plant-wide rule only */
  unitId: string | null;
  kind: PolicyKind;
  /** the instant without a version in force */
  at: Date;
}

/** The approved versions the unit (or plant) may use: how many, the next start after the instant, the plant's zone. */
const APPROVED_SQL = `SELECT count(*)::int AS "versions", min(p."effective_from") FILTER (WHERE p."effective_from" > $4) AS "from",
       max(t."timezone") AS "zone"
  FROM "accounting_policies" p JOIN "tenants" t ON t."id" = p."tenant_id"
 WHERE p."tenant_id" = $1 AND p."policy_kind" = $2::accounting_policy_kind AND p."approved_at" IS NOT NULL
   AND (p."unit_id" IS NULL OR p."unit_id" = $3::uuid)`;

/**
 * The 422 POLICY_NOT_APPROVED of a rule without a version in force at an instant. It reads why: no approved version at
 * all ("not configured", someone must sign one off), or approved versions that do not cover the instant (from when the
 * rule applies). Called only once a lookup found nothing, so the normal path costs no query.
 */
export async function policyNotInForce(
  manager: EntityManager,
  miss: PolicyMiss,
): Promise<UnprocessableEntityException> {
  const [row] = await manager.query<
    Array<{ versions: number; from: Date | null; zone: string | null }>
  >(APPROVED_SQL, [miss.tenantId, miss.kind, miss.unitId, miss.at]);
  if (!row?.versions) return policyNotApproved(miss.kind, miss.unitId);
  return policyNotApproved(miss.kind, miss.unitId, {
    at: miss.at,
    appliesFrom: row.from ? new Date(row.from) : null,
    timeZone: row.zone && isValidTimeZone(row.zone) ? row.zone : 'UTC',
  });
}
