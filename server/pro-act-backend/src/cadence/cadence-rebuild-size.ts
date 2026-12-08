import { EntityManager } from 'typeorm';
import { appConfig } from '../config/app-config';
import type { DayRange } from '../periods/day-blockers';

/** How much a cadence approval would rebuild: dates with a current period, and events the re-derive may re-date. */
export interface RebuildSize {
  days: number;
  events: number;
}

/** Above either limit the rebuild runs as a worker job (202); at or below both it stays in the request. */
export interface RebuildLimits {
  maxEvents: number;
  maxDays: number;
}

/**
 * The range's current periods (dates and hull of their bounds) and the unit's events starting inside that hull, the
 * rows `rederiveEventDays` may rewrite; counted no further than `$5` (the event limit + 1). Uses
 * IDX_production_periods_tenant_date and IDX_production_events_tenant_unit_start.
 */
export const REBUILD_SIZE_SQL = `
WITH p AS (
  SELECT min("local_date") AS "first", max("local_date") AS "last", min("utc_start") AS "start", max("utc_end") AS "end"
    FROM "current_production_periods"
   WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" >= $3::date
     AND ($4::date IS NULL OR "local_date" < $4::date)
)
SELECT (p."last" - p."first" + 1)::int AS "days",
       (SELECT count(*)::int FROM (
          SELECT 1 FROM "production_events" e
           WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND e."start_time" >= p."start" AND e."start_time" < p."end"
           LIMIT $5) n) AS "events"
  FROM p`;

export async function measureRebuild(
  manager: EntityManager,
  range: DayRange,
  limits: RebuildLimits,
): Promise<RebuildSize> {
  const [row] = await manager.query<
    Array<{ days: number | null; events: number | null }>
  >(REBUILD_SIZE_SQL, [
    range.tenantId,
    range.unitId,
    range.fromDate,
    range.toDate,
    limits.maxEvents + 1,
  ]);
  return { days: Number(row?.days ?? 0), events: Number(row?.events ?? 0) };
}

export function rebuildRunsAsJob(
  size: RebuildSize,
  limits: RebuildLimits,
): boolean {
  return size.days > limits.maxDays || size.events > limits.maxEvents;
}

/** The configured limits (`CADENCE_REBUILD_SYNC_MAX_EVENTS`, `CADENCE_REBUILD_SYNC_MAX_DAYS`). */
export function rebuildLimits(): RebuildLimits {
  const config = appConfig();
  return {
    maxEvents: config.CADENCE_REBUILD_SYNC_MAX_EVENTS,
    maxDays: config.CADENCE_REBUILD_SYNC_MAX_DAYS,
  };
}
