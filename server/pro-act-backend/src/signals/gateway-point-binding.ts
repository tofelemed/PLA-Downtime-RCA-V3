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
 * alias), open or resolved (a bound point keeps its row, P3 fix wave), or none when the point was never listed (a
 * PI connection has no point issues).
 */
const POINT_UNIT = `SELECT p."unit_code" AS "unitCode", u."id" AS "unitId", u."code" AS "plantUnit"
    FROM "gateway_point_issues" p
    LEFT JOIN "mqtt_code_aliases" a ON a."tenant_id" = p."tenant_id" AND a."connection_id" = p."connection_id"
      AND a."field" = 'unit' AND lower(a."source_code") = lower(p."unit_code")
    LEFT JOIN LATERAL (
      SELECT "id", "code" FROM "units" WHERE "tenant_id" = p."tenant_id"
        AND lower("code") = lower(COALESCE(a."target_code", p."unit_code"))
        ORDER BY ("code" = COALESCE(a."target_code", p."unit_code")) DESC LIMIT 1
    ) u ON true
   WHERE p."tenant_id" = $1 AND p."connection_id" = $2 AND p."point" = $3
   ORDER BY p."last_seen" DESC LIMIT 1`;

const RESOLVE_POINT_ISSUES = `UPDATE "gateway_point_issues" SET "resolved_at" = now(),
         "row_version" = "row_version" + 1, "updated_at" = now()
   WHERE "tenant_id" = $1 AND "connection_id" = $2 AND "point" = $3 AND "resolved_at" IS NULL`;

/**
 * 422 POINT_UNIT_MISMATCH when the gateway sends the point under another unit than the signal's (06 §3.3): its
 * samples would be stored against the wrong unit. Also when the point is already bound (its issues resolved): the
 * last known unit still decides. A point the gateway never listed is not checked.
 */
export async function assertPointUnit(
  manager: EntityManager,
  binding: PointBinding,
): Promise<void> {
  const rows = await manager.query<
    Array<{ unitCode: string; unitId: string | null; plantUnit: string | null }>
  >(POINT_UNIT, [binding.tenantId, binding.connectionId, binding.sourceKey]);
  const listed = rows[0];
  if (!listed?.unitId || listed.unitId === binding.unitId) return;
  throw new UnprocessableEntityException({
    code: 'POINT_UNIT_MISMATCH',
    message: `The gateway sends point ${binding.sourceKey} for plant unit ${listed.plantUnit ?? listed.unitCode}; bind it to a signal of that unit`,
    details: { plantUnit: listed.plantUnit, gatewayUnitCode: listed.unitCode },
  });
}

/**
 * Marks the point's open issues resolved once a signal binds it (kept, with the unit code, for later unit checks):
 * the next batch is judged against the new binding and re-opens the point only if it still needs a person (an
 * unbound point or a value in another unit).
 */
export async function resolvePointIssues(
  manager: EntityManager,
  binding: PointBinding,
): Promise<void> {
  await manager.query(RESOLVE_POINT_ISSUES, [
    binding.tenantId,
    binding.connectionId,
    binding.sourceKey,
  ]);
}
