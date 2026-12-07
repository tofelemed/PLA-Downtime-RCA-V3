import { EntityManager } from 'typeorm';
import type { BoundedInterval } from '../domain/time/interval-algebra';

export interface EventDayScope {
  tenantId: string;
  unitId: string;
  /** operational dates whose periods were built or rebuilt */
  dates: readonly string[];
  /** the union of the dates' old and new bounds */
  window: BoundedInterval;
}

/** Rows to date again: the gateway's declared rows keep their day (D-P4-1); rows already dated right are skipped. */
const KEEP_ROWS = `
        AND NOT (e."declared_figures" IS NOT NULL AND e."physical_type"::text = 'production_loss'
                 AND e."source_connection_id" IS NOT NULL)
        AND NOT EXISTS (
              SELECT 1 FROM "event_production_day"(e."tenant_id", e."unit_id", e."start_time", e."end_time",
                       e."physical_type"::text = 'production_loss' AND e."declared_figures" IS NOT NULL) d
               WHERE d."production_date" IS NOT DISTINCT FROM e."production_date"
                 AND d."shift_name" IS NOT DISTINCT FROM e."shift_name")`;

/** Rows dated on one of the dates. Uses IDX_production_events_tenant_unit_day. */
const BY_DATE = `UPDATE "production_events" e SET "production_date" = NULL
      WHERE e."tenant_id" = $1 AND e."unit_id" = $2
        AND e."production_date" = ANY($3::date[])${KEEP_ROWS}`;

/** Rows starting inside the window. Uses IDX_production_events_tenant_unit_start. */
const BY_START = `UPDATE "production_events" e SET "production_date" = NULL
      WHERE e."tenant_id" = $1 AND e."unit_id" = $2
        AND e."start_time" >= $3 AND e."start_time" < $4${KEEP_ROWS}`;

/**
 * B01: events stored before their shift instances existed, or dated by instances a calendar republish replaced, are
 * dated again. Each of the unit's rows dated on one of `dates`, or starting inside `window`, gets `production_date =
 * NULL`; the trigger `trg_production_events_day` (UPDATE OF production_date) derives it again from the instances in
 * place; rows the rule would date the same are not written. The gateway's declared rows keep the day the gateway
 * wrote (D-P4-1). Two statements, one per index (P4 review #4): an OR of the two conditions scanned every event of
 * the unit. A row the first statement dated again is dated right, so the second skips it. Returns the rows re-dated.
 */
export async function rederiveEventDays(
  manager: EntityManager,
  scope: EventDayScope,
): Promise<number> {
  if (scope.dates.length === 0) return 0;
  // an UPDATE answers [rows, affected count]
  const [, byDate] = await manager.query<[unknown[], number]>(BY_DATE, [
    scope.tenantId,
    scope.unitId,
    [...scope.dates],
  ]);
  const [, byStart] = await manager.query<[unknown[], number]>(BY_START, [
    scope.tenantId,
    scope.unitId,
    scope.window.start,
    scope.window.end,
  ]);
  return byDate + byStart;
}

/** A period's unit, date and bounds (created, retired or desired). */
export interface DatedSpan {
  unitId: string;
  localDate: string;
  utcStart: Date;
  utcEnd: Date;
}

/** `rederiveEventDays` per unit over the spans' dates and the hull of their bounds. Returns the rows re-dated. */
export async function rederiveForSpans(
  manager: EntityManager,
  tenantId: string,
  spans: readonly DatedSpan[],
): Promise<number> {
  const byUnit = new Map<string, DatedSpan[]>();
  for (const span of spans) {
    byUnit.set(span.unitId, [...(byUnit.get(span.unitId) ?? []), span]);
  }
  let count = 0;
  for (const [unitId, ofUnit] of byUnit) {
    count += await rederiveEventDays(manager, {
      tenantId,
      unitId,
      dates: [...new Set(ofUnit.map((span) => span.localDate))],
      window: {
        start: new Date(Math.min(...ofUnit.map((s) => s.utcStart.getTime()))),
        end: new Date(Math.max(...ofUnit.map((s) => s.utcEnd.getTime()))),
      },
    });
  }
  return count;
}
