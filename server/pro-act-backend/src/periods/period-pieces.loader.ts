import { EntityManager } from 'typeorm';
import type { InstancePiece } from '../domain/periods/period-builder';

interface PieceRow {
  id: string;
  unit_id: string;
  local_date: string;
  shift_name: string;
  utc_start: Date;
  utc_end: Date;
  is_excluded: boolean;
  exclusion_kind: string | null;
  calendar_version_id: string;
}

const COLUMNS = `si."id", si."unit_id", to_char(si."local_date", 'YYYY-MM-DD') AS "local_date", si."shift_name",
       si."utc_start", si."utc_end", si."is_excluded", si."exclusion_kind", si."calendar_version_id"`;

function toPiece(row: PieceRow): InstancePiece {
  return {
    id: row.id,
    unitId: row.unit_id,
    localDate: row.local_date,
    shiftName: row.shift_name,
    utcStart: new Date(row.utc_start),
    utcEnd: new Date(row.utc_end),
    isExcluded: row.is_excluded,
    exclusionKind: row.exclusion_kind,
    calendarVersionId: row.calendar_version_id,
  };
}

/**
 * Every shift instance of the unit dates that have a piece starting in `[from, to)` (P4 4.4): a day period needs all
 * pieces of its date, a shift period all pieces of its shift. Uses IDX_shift_instances_tenant_unit_date.
 */
export async function loadPieces(
  manager: EntityManager,
  scope: { tenantId: string; unitIds: readonly string[]; from: Date; to: Date },
): Promise<InstancePiece[]> {
  if (scope.unitIds.length === 0) return [];
  const rows = await manager.query<PieceRow[]>(
    `SELECT ${COLUMNS}
       FROM "shift_instances" si
      WHERE si."tenant_id" = $1 AND si."unit_id" = ANY($2::uuid[])
        AND (si."unit_id", si."local_date") IN (
          SELECT d."unit_id", d."local_date" FROM "shift_instances" d
           WHERE d."tenant_id" = $1 AND d."unit_id" = ANY($2::uuid[]) AND d."utc_start" >= $3 AND d."utc_start" < $4)
      ORDER BY si."unit_id", si."utc_start"`,
    [scope.tenantId, [...scope.unitIds], scope.from, scope.to],
  );
  return rows.map(toPiece);
}

/** Every shift instance of a unit's operational dates `[fromDate, toDate)` (a cadence rebuild range). */
export async function loadPiecesOfDates(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string; fromDate: string; toDate: string },
): Promise<InstancePiece[]> {
  const rows = await manager.query<PieceRow[]>(
    `SELECT ${COLUMNS}
       FROM "shift_instances" si
      WHERE si."tenant_id" = $1 AND si."unit_id" = $2
        AND si."local_date" >= $3::date AND si."local_date" < $4::date
      ORDER BY si."utc_start"`,
    [scope.tenantId, scope.unitId, scope.fromDate, scope.toDate],
  );
  return rows.map(toPiece);
}
