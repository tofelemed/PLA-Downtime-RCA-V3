import { EntityManager } from 'typeorm';
import { reviewEventDay } from '../../production-event/revisions/declared-day-items';

interface DayRow {
  id: string;
  tenant_id: string;
  unit_id: string | null;
  declared: boolean;
}

async function dayRowOf(
  manager: EntityManager,
  rowId: string,
): Promise<DayRow | undefined> {
  const [row] = await manager.query<DayRow[]>(
    `SELECT "id", "tenant_id", "unit_id",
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
