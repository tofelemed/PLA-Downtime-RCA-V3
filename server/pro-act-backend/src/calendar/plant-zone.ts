import { EntityManager } from 'typeorm';
import { invalid } from './calendar-errors';

/**
 * T13 (owner #4, Task 1.4): the plant (tenant) owns the time zone. A write may leave a zone out or repeat the
 * plant's; any other zone is 422 `TIMEZONE_NOT_PLANT_ZONE`, naming the field and the plant zone.
 */
export function assertPlantZone(
  plantZone: string,
  given: string | undefined | null,
  field: string,
): void {
  if (given === undefined || given === null || given === plantZone) return;
  throw invalid(
    'TIMEZONE_NOT_PLANT_ZONE',
    `${field} must be the plant time zone ${plantZone}`,
  );
}

/**
 * Every site of the plant and its draft calendar versions follow a new plant zone (and the sites lose the
 * UTC fallback flag). Published versions are immutable (trigger `calendar_versions_published_immutable`) and
 * are never touched: the zone change itself is refused while one exists (409 `TIMEZONE_LOCKED`).
 */
export async function syncPlantZone(
  manager: EntityManager,
  tenantId: string,
  timezone: string,
): Promise<void> {
  await manager.query(
    `UPDATE "sites" SET "timezone" = $2, "timezone_fallback" = false,
            "row_version" = "row_version" + 1, "updated_at" = now()
      WHERE "tenant_id" = $1 AND ("timezone" <> $2 OR "timezone_fallback")`,
    [tenantId, timezone],
  );
  await manager.query(
    `UPDATE "calendar_versions" SET "timezone" = $2,
            "row_version" = "row_version" + 1, "updated_at" = now()
      WHERE "tenant_id" = $1 AND "state" = 'draft' AND "timezone" <> $2`,
    [tenantId, timezone],
  );
}
