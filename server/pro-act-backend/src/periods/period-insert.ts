import { EntityManager } from 'typeorm';
import type { DesiredPeriod } from '../domain/periods/period-builder';

/** The desired periods as parallel arrays for `unnest` (position = order). */
function columnsOf(desired: readonly DesiredPeriod[]): unknown[] {
  return [
    desired.map((p) => p.unitId),
    desired.map((p) => p.shiftInstanceId),
    desired.map((p) => p.calendarVersionId),
    desired.map((p) => p.utcStart),
    desired.map((p) => p.utcEnd),
    desired.map((p) => p.localDate),
    desired.map((p) => p.shiftName),
    desired.map((p) => p.isExcluded),
    desired.map((p) => p.exclusionKind),
    desired.map((p) => p.grain),
  ];
}

const DESIRED = `unnest($2::uuid[], $3::uuid[], $4::uuid[], $5::timestamptz[], $6::timestamptz[], $7::date[],
                $8::varchar[], $9::boolean[], $10::varchar[], $11::varchar[]) WITH ORDINALITY
         AS d("unit_id", "shift_instance_id", "calendar_version_id", "utc_start", "utc_end", "local_date",
              "shift_name", "is_excluded", "exclusion_kind", "grain", "ord")`;

/** Inserts the desired periods no current period overlaps; returns the new ids. Uses EX_production_periods_unit_no_overlap. */
export async function insertPeriods(
  manager: EntityManager,
  tenantId: string,
  desired: readonly DesiredPeriod[],
): Promise<Array<{ id: string }>> {
  if (desired.length === 0) return [];
  return manager.query(
    `INSERT INTO "production_periods" ("tenant_id", "row_version", "unit_id", "shift_instance_id",
            "calendar_version_id", "utc_start", "utc_end", "local_date", "shift_name", "is_excluded", "exclusion_kind", "grain")
     SELECT $1, 1, d."unit_id", d."shift_instance_id", d."calendar_version_id", d."utc_start", d."utc_end",
            d."local_date", d."shift_name", d."is_excluded", d."exclusion_kind", d."grain"
       FROM ${DESIRED}
      WHERE NOT EXISTS (SELECT 1 FROM "production_periods" p WHERE p."unit_id" = d."unit_id" AND p."retired_at" IS NULL
              AND tstzrange(p."utc_start", p."utc_end", '[)') && tstzrange(d."utc_start", d."utc_end", '[)'))
      ORDER BY d."ord"
     RETURNING "id"`,
    [tenantId, ...columnsOf(desired)],
  );
}

/** Desired periods without a current period of the same bounds: they overlap one with other bounds. */
export async function countSkipped(
  manager: EntityManager,
  tenantId: string,
  desired: readonly DesiredPeriod[],
): Promise<number> {
  if (desired.length === 0) return 0;
  const rows: Array<{ count: number }> = await manager.query(
    `SELECT count(*)::int AS "count" FROM ${DESIRED}
      WHERE NOT EXISTS (SELECT 1 FROM "production_periods" p
              WHERE p."tenant_id" = $1 AND p."unit_id" = d."unit_id" AND p."retired_at" IS NULL
                AND p."utc_start" = d."utc_start" AND p."utc_end" = d."utc_end")`,
    [tenantId, ...columnsOf(desired)],
  );
  return rows[0]?.count ?? 0;
}
