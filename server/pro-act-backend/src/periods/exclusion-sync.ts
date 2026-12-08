import { EntityManager } from 'typeorm';
import { addDays } from '../domain/calendar/wall-clock';
import type { InstancePiece } from '../domain/periods/period-builder';
import { loadPiecesOfDates } from './period-pieces.loader';

export interface PeriodExclusion {
  isExcluded: boolean;
  exclusionKind: string | null;
}

interface KeptPeriodRow {
  id: string;
  utc_start: Date;
  utc_end: Date;
  is_excluded: boolean;
  exclusion_kind: string | null;
}

/**
 * The exclusion of a period from the calendar pieces it overlaps (D-P4-4): excluded only when every piece is, with
 * the first piece's kind; a partial exclusion stays inside the period (T03); no piece is no exclusion.
 */
export function exclusionOf(
  period: { utcStart: Date; utcEnd: Date },
  pieces: readonly InstancePiece[],
): PeriodExclusion {
  const inside = pieces
    .filter((p) => p.utcStart < period.utcEnd && p.utcEnd > period.utcStart)
    .sort((a, b) => a.utcStart.getTime() - b.utcStart.getTime());
  const excluded = inside.length > 0 && inside.every((p) => p.isExcluded);
  return {
    isExcluded: excluded,
    exclusionKind: excluded ? inside[0].exclusionKind : null,
  };
}

async function keptPeriods(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string; dates: readonly string[] },
): Promise<KeptPeriodRow[]> {
  return manager.query<KeptPeriodRow[]>(
    `SELECT "id", "utc_start", "utc_end", "is_excluded", "exclusion_kind" FROM "current_production_periods"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" = ANY($3::date[])
      ORDER BY "utc_start"`,
    [scope.tenantId, scope.unitId, [...scope.dates]],
  );
}

/**
 * T04 (5.9): on each kept date (approved revision, actuals adjustment, data hold), after the rebuild's period locks,
 * the periods keep their ids but take `is_excluded` / `exclusion_kind` from the date's current calendar pieces, so a
 * removed or added holiday reaches an approved day. Returns the ids whose flags changed; the caller queues their
 * recompute, and an approved revision then gets a restatement proposal (decision 3).
 */
export async function syncKeptExclusions(
  manager: EntityManager,
  scope: { tenantId: string; unitId: string; dates: readonly string[] },
): Promise<string[]> {
  if (scope.dates.length === 0) return [];
  const sorted = [...scope.dates].sort();
  const periods = await keptPeriods(manager, scope);
  const pieces = (
    await loadPiecesOfDates(manager, {
      tenantId: scope.tenantId,
      unitId: scope.unitId,
      fromDate: sorted[0],
      toDate: addDays(sorted[sorted.length - 1], 1),
    })
  ).filter((piece) => sorted.includes(piece.localDate));
  const changed: string[] = [];
  for (const row of periods) {
    const want = exclusionOf(
      { utcStart: new Date(row.utc_start), utcEnd: new Date(row.utc_end) },
      pieces,
    );
    if (
      want.isExcluded === row.is_excluded &&
      want.exclusionKind === row.exclusion_kind
    )
      continue;
    await manager.query(
      `UPDATE "production_periods" SET "is_excluded" = $2, "exclusion_kind" = $3, "row_version" = "row_version" + 1
        WHERE "id" = $1 AND "tenant_id" = $4`,
      [row.id, want.isExcluded, want.exclusionKind, scope.tenantId],
    );
    changed.push(row.id);
  }
  return changed;
}
