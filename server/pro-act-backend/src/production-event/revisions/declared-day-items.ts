import { EntityManager } from 'typeorm';
import {
  DECLARED_DAY_FINDINGS,
  declaredDayFindings,
} from '../../domain/events/declared-day-review';
import type { DeclaredEventKey } from '../../domain/accounting/declared-match';
import { periodsOfDate } from '../../periods/date-periods';
import { openOnce, resolveOpen, ReviewedEvent } from './review-item-rows';

/** A unit's operational date. */
export interface UnitDate {
  tenantId: string;
  unitId: string;
  localDate: string;
}

interface DeclaredRow {
  id: string;
  production_date: string | null;
  shift_name: string | null;
  start_time: Date;
  end_time: Date | null;
}

const DECLARED_COLUMNS = `"id", to_char("production_date", 'YYYY-MM-DD') AS "production_date", "shift_name",
       "start_time", "end_time"`;

const keyOf = (row: DeclaredRow): DeclaredEventKey => ({
  productionDate: row.production_date,
  shiftName: row.shift_name,
  start: new Date(row.start_time),
  end: row.end_time ? new Date(row.end_time) : null,
});

/** The date's current periods (as matching keys) and the shift names of its calendar instances. */
async function dayContext(manager: EntityManager, day: UnitDate) {
  const [periods, names] = await Promise.all([
    periodsOfDate(manager, day),
    manager.query<Array<{ shift_name: string }>>(
      `SELECT DISTINCT "shift_name" FROM "shift_instances"
        WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" = $3::date`,
      [day.tenantId, day.unitId, day.localDate],
    ),
  ]);
  return { periods, shiftNames: names.map((row) => row.shift_name) };
}

/** Opens the event's day findings and resolves the ones gone (and a legacy `declared_window_mismatch`). */
async function applyFindings(
  manager: EntityManager,
  event: ReviewedEvent,
  found: readonly string[],
  sourceRevisionId: string | null,
): Promise<void> {
  for (const kind of DECLARED_DAY_FINDINGS) {
    if (found.includes(kind)) {
      await openOnce(manager, event, kind, sourceRevisionId);
    } else {
      await resolveOpen(manager, event.id, kind);
    }
  }
  await resolveOpen(manager, event.id, 'declared_window_mismatch');
}

/**
 * Reviews one declared event against its production date (P4 4.7): its date and shift are read back (the trigger
 * `trg_production_events_day` sets them on write), then `declaredDayFindings`.
 */
export async function reviewEventDay(
  manager: EntityManager,
  event: { id: string; tenantId: string; unitId: string },
  sourceRevisionId: string | null,
): Promise<void> {
  const [row] = await manager.query<DeclaredRow[]>(
    `SELECT ${DECLARED_COLUMNS} FROM "production_events" WHERE "id" = $1`,
    [event.id],
  );
  if (!row) return;
  const key = keyOf(row);
  const context = key.productionDate
    ? await dayContext(manager, { ...event, localDate: key.productionDate })
    : { periods: [], shiftNames: [] };
  const found = declaredDayFindings({ event: key, ...context });
  await applyFindings(manager, event, found, sourceRevisionId);
}

/**
 * Re-reviews every live declared production loss event of the unit and date (P4 4.7): after a rebuild or when the
 * date's periods are first materialised (A25). Uses IDX_production_events_declared_day.
 */
export async function reviewDay(
  manager: EntityManager,
  day: UnitDate,
): Promise<void> {
  const rows = await manager.query<DeclaredRow[]>(
    `SELECT ${DECLARED_COLUMNS} FROM "production_events"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "production_date" = $3::date
        AND "physical_type" = 'production_loss' AND "declared_figures" IS NOT NULL
        AND "retracted_at" IS NULL AND "end_time" IS NOT NULL
      ORDER BY "start_time", "id"`,
    [day.tenantId, day.unitId, day.localDate],
  );
  if (rows.length === 0) return;
  const context = await dayContext(manager, day);
  for (const row of rows) {
    const found = declaredDayFindings({ event: keyOf(row), ...context });
    await applyFindings(
      manager,
      { id: row.id, tenantId: day.tenantId },
      found,
      null,
    );
  }
}

/** `reviewDay` for each distinct unit and operational date of the periods (in date order). */
export async function reviewDaysOf(
  manager: EntityManager,
  tenantId: string,
  periods: ReadonlyArray<{ unitId: string; localDate: string }>,
): Promise<void> {
  const days = new Map<string, UnitDate>();
  for (const { unitId, localDate } of periods) {
    days.set(`${unitId}|${localDate}`, { tenantId, unitId, localDate });
  }
  const ordered = [...days.values()].sort(
    (a, b) =>
      a.localDate.localeCompare(b.localDate) ||
      a.unitId.localeCompare(b.unitId),
  );
  for (const day of ordered) await reviewDay(manager, day);
}
