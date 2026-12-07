import { EntityManager } from 'typeorm';
import { reviewEventDay } from '../../production-event/revisions/declared-day-items';
import {
  openOnce,
  resolveOpen,
} from '../../production-event/revisions/review-item-rows';

interface DayRow {
  id: string;
  tenant_id: string;
  unit_id: string | null;
  production_date: string | null;
  declared: boolean;
}

async function dayRowOf(
  manager: EntityManager,
  rowId: string,
): Promise<DayRow | undefined> {
  const [row] = await manager.query<DayRow[]>(
    `SELECT "id", "tenant_id", "unit_id", to_char("production_date", 'YYYY-MM-DD') AS "production_date",
            ("physical_type" = 'production_loss' AND "declared_figures" IS NOT NULL AND "end_time" IS NOT NULL
             AND "retracted_at" IS NULL) AS "declared"
       FROM "production_events" WHERE "id" = $1`,
    [rowId],
  );
  return row;
}

/**
 * A declared gateway loss once its stated date and shift are on the row (P4 4.7): the day findings against that
 * date (`reviewEventDay`). The review at write time saw the date the trigger derived from the window.
 */
export async function reviewDeclaredDay(
  manager: EntityManager,
  rowId: string,
): Promise<void> {
  const row = await dayRowOf(manager, rowId);
  if (!row?.declared || !row.unit_id) return;
  await reviewEventDay(
    manager,
    { id: row.id, tenantId: row.tenant_id, unitId: row.unit_id },
    null,
  );
}

/**
 * A gateway stop (P4 4.7): the plant's production date (the day trigger, from the calendar) against the date the
 * source stated — a different one opens `production_date_mismatch` (the plant's date stays), an equal one resolves it.
 */
export async function reviewStatedDate(
  manager: EntityManager,
  rowId: string,
  statedDate: string,
): Promise<void> {
  const row = await dayRowOf(manager, rowId);
  if (!row) return;
  const event = { id: row.id, tenantId: row.tenant_id };
  if (row.production_date !== null && row.production_date !== statedDate) {
    await openOnce(manager, event, 'production_date_mismatch', null);
  } else {
    await resolveOpen(manager, row.id, 'production_date_mismatch');
  }
}
