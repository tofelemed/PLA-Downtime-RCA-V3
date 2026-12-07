import { EntityManager } from 'typeorm';
import { FeedAlertKind } from '../entities/gateway-feed-alert.entity';
import { FeedCondition } from './feed-conditions';
import { FeedSpan, MonitoredConnection } from './feed-monitor-input';

const MINUTE_MS = 60_000;

/** An alert row the run raised (new under its dedupe key). */
export interface RaisedAlert {
  id: string;
  kind: FeedAlertKind;
  dedupeKey: string;
  unitCode: string;
  productionDate: string | null;
  shiftName: string | null;
  gatewayId: string | null;
  eventId: string | null;
  dueAt: Date;
}

/** One alert per dedupe key: a key already stored (open or cleared) adds nothing. */
const RAISE_SQL = `INSERT INTO "gateway_feed_alerts" ("tenant_id", "row_version", "connection_id", "kind", "dedupe_key",
    "unit_code", "production_date", "shift_name", "event_id", "gateway_id", "due_at", "raised_at", "detail")
  SELECT $1, 1, $2, x."kind", x."dedupe_key", x."unit_code", x."production_date", x."shift_name", x."event_id",
         x."gateway_id", x."due_at", $3, '{}'::jsonb
    FROM jsonb_to_recordset($4::jsonb) AS x("kind" text, "dedupe_key" text, "unit_code" text, "production_date" date,
         "shift_name" text, "event_id" uuid, "gateway_id" text, "due_at" timestamptz)
  ON CONFLICT ("tenant_id", "connection_id", "dedupe_key") DO NOTHING
  RETURNING "id"::text AS "id", "kind", "dedupe_key" AS "dedupeKey", "unit_code" AS "unitCode",
            to_char("production_date", 'YYYY-MM-DD') AS "productionDate", "shift_name" AS "shiftName",
            "gateway_id" AS "gatewayId", "event_id"::text AS "eventId", "due_at" AS "dueAt"`;

/**
 * Clears the open alerts whose condition is gone. Only alerts the run could see again are judged: every gateway
 * alert, and PLA alerts whose shift or event lies in the span (an older alert is neither confirmed nor cleared).
 */
const CLEAR_SQL = `UPDATE "gateway_feed_alerts"
     SET "cleared_at" = $3, "updated_at" = now(), "row_version" = "row_version" + 1
   WHERE "tenant_id" = $1 AND "connection_id" = $2 AND "cleared_at" IS NULL
     AND NOT ("dedupe_key" = ANY($4::text[]))
     AND ("kind" = 'gateway_offline'
          OR ("kind" = 'pla_missing' AND "due_at" >= $5)
          OR ("kind" = 'pla_unconfirmed' AND "due_at" >= $6))`;

export async function raiseAlerts(
  manager: EntityManager,
  connection: MonitoredConnection,
  conditions: readonly FeedCondition[],
  now: Date,
): Promise<RaisedAlert[]> {
  if (conditions.length === 0) return [];
  const rows = conditions.map((condition) => ({
    kind: condition.kind,
    dedupe_key: condition.dedupeKey,
    unit_code: condition.unitCode ?? '',
    production_date: condition.productionDate ?? null,
    shift_name: condition.shiftName ?? null,
    event_id: condition.eventId ?? null,
    gateway_id: condition.gatewayId ?? null,
    due_at: condition.dueAt.toISOString(),
  }));
  return manager.query<RaisedAlert[]>(RAISE_SQL, [
    connection.tenantId,
    connection.connectionId,
    now,
    JSON.stringify(rows),
  ]);
}

/** Sets `cleared_at = now` on the open alerts of the span whose condition no longer holds; returns how many. */
export async function clearAlerts(
  manager: EntityManager,
  connection: MonitoredConnection,
  conditions: readonly FeedCondition[],
  span: FeedSpan,
): Promise<number> {
  const { plaDueMinutes, confirmDueMinutes } = connection.monitoring;
  const from = span.from.getTime();
  // an UPDATE answers [rows, affected] through TypeORM's postgres driver
  const [, cleared] = await manager.query<[unknown[], number]>(CLEAR_SQL, [
    connection.tenantId,
    connection.connectionId,
    span.to,
    conditions.map((condition) => condition.dedupeKey),
    new Date(from + plaDueMinutes * MINUTE_MS),
    new Date(from + confirmDueMinutes * MINUTE_MS),
  ]);
  return cleared;
}
