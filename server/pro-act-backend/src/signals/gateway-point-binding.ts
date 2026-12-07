import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

/** The point a signal binds: the connection's source key (a gateway `point`) and the unit the signal is for. */
export interface PointBinding {
  tenantId: string;
  connectionId: string;
  sourceKey: string;
  unitId: string;
}

/**
 * The unit a gateway point was last listed under (`gateway_point_issues.unit_code`, after the connection's unit
 * alias), or none when the point was never listed (a PI connection has no point issues).
 */
const POINT_UNIT = `SELECT p."unit_code" AS "unitCode", u."id" AS "unitId"
    FROM "gateway_point_issues" p
    LEFT JOIN "mqtt_code_aliases" a ON a."tenant_id" = p."tenant_id" AND a."connection_id" = p."connection_id"
      AND a."field" = 'unit' AND lower(a."source_code") = lower(p."unit_code")
    LEFT JOIN LATERAL (
      SELECT "id" FROM "units" WHERE "tenant_id" = p."tenant_id"
        AND lower("code") = lower(COALESCE(a."target_code", p."unit_code"))
        ORDER BY ("code" = COALESCE(a."target_code", p."unit_code")) DESC LIMIT 1
    ) u ON true
   WHERE p."tenant_id" = $1 AND p."connection_id" = $2 AND p."point" = $3
   ORDER BY p."last_seen" DESC LIMIT 1`;

const CLEAR_POINT_ISSUES = `DELETE FROM "gateway_point_issues"
   WHERE "tenant_id" = $1 AND "connection_id" = $2 AND "point" = $3`;

/**
 * 422 POINT_UNIT_MISMATCH when the gateway sends the point under another unit than the signal's (06 §3.3): its
 * samples would be stored against the wrong unit. A point the gateway never listed is not checked.
 */
export async function assertPointUnit(
  manager: EntityManager,
  binding: PointBinding,
): Promise<void> {
  const rows = await manager.query<
    Array<{ unitCode: string; unitId: string | null }>
  >(POINT_UNIT, [binding.tenantId, binding.connectionId, binding.sourceKey]);
  const listed = rows[0];
  if (!listed?.unitId || listed.unitId === binding.unitId) return;
  throw new UnprocessableEntityException({
    code: 'POINT_UNIT_MISMATCH',
    message: `The gateway sends point ${binding.sourceKey} for unit ${listed.unitCode}; bind it to a signal of that unit`,
  });
}

/**
 * Clears the point's listed issues once a signal binds it: the next batch is judged against the new binding and
 * lists the point again only if it still needs a person (an unbound point or a value in another unit).
 */
export async function clearPointIssues(
  manager: EntityManager,
  binding: PointBinding,
): Promise<void> {
  await manager.query(CLEAR_POINT_ISSUES, [
    binding.tenantId,
    binding.connectionId,
    binding.sourceKey,
  ]);
}
