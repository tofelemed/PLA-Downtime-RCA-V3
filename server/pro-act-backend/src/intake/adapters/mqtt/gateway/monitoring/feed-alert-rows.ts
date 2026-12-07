import { EntityManager } from 'typeorm';
import { FeedAlertKind } from '../entities/gateway-feed-alert.entity';
import { FeedCondition } from './feed-conditions';
import { FeedSpan, MonitoredConnection } from './feed-monitor-input';

const MINUTE_MS = 60_000;

/** An alert row the run raised (new under its dedupe key, or a cleared one re-opened). */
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

/**
 * One alert per dedupe key: an open key adds nothing; a cleared key whose condition recurs is re-opened (raised
 * again now, its clear reason dropped), so a gateway that goes offline twice alerts twice.
 */
const RAISE_SQL = `INSERT INTO "gateway_feed_alerts" ("tenant_id", "row_version", "connection_id", "kind", "dedupe_key",
    "unit_code", "production_date", "shift_name", "event_id", "gateway_id", "due_at", "raised_at", "detail")
  SELECT $1, 1, $2, x."kind", x."dedupe_key", x."unit_code", x."production_date", x."shift_name", x."event_id",
         x."gateway_id", x."due_at", $3, '{}'::jsonb
    FROM jsonb_to_recordset($4::jsonb) AS x("kind" text, "dedupe_key" text, "unit_code" text, "production_date" date,
         "shift_name" text, "event_id" uuid, "gateway_id" text, "due_at" timestamptz)
  ON CONFLICT ("tenant_id", "connection_id", "dedupe_key") DO UPDATE
     SET "cleared_at" = NULL, "raised_at" = EXCLUDED."raised_at", "due_at" = EXCLUDED."due_at",
         "event_id" = EXCLUDED."event_id", "detail" = '{}'::jsonb, "updated_at" = now(),
         "row_version" = "gateway_feed_alerts"."row_version" + 1
   WHERE "gateway_feed_alerts"."cleared_at" IS NOT NULL
  RETURNING "id"::text AS "id", "kind", "dedupe_key" AS "dedupeKey", "unit_code" AS "unitCode",
            to_char("production_date", 'YYYY-MM-DD') AS "productionDate", "shift_name" AS "shiftName",
            "gateway_id" AS "gatewayId", "event_id"::text AS "eventId", "due_at" AS "dueAt"`;

const CLEAR_SET = `"cleared_at" = $3, "updated_at" = now(), "row_version" = "row_version" + 1`;

/**
 * Clears the open alerts whose condition is gone. Only alerts the run could see again are judged: every gateway
 * alert, and PLA alerts whose shift or event lies in the span.
 */
const CLEAR_SQL = `UPDATE "gateway_feed_alerts"
     SET ${CLEAR_SET}, "detail" = "detail" || '{"clearedReason":"condition_gone"}'::jsonb
   WHERE "tenant_id" = $1 AND "connection_id" = $2 AND "cleared_at" IS NULL
     AND NOT ("dedupe_key" = ANY($4::text[]))
     AND ("kind" = 'gateway_offline'
          OR ("kind" = 'pla_missing' AND "due_at" >= $5)
          OR ("kind" = 'pla_unconfirmed' AND "due_at" >= $6))
  RETURNING "id"::text AS "id"`;

/** The open PLA alerts the run can no longer judge (older than the look-back): cleared as `aged_out`. */
const AGE_OUT_SQL = `UPDATE "gateway_feed_alerts"
     SET ${CLEAR_SET}, "detail" = "detail" || '{"clearedReason":"aged_out"}'::jsonb
   WHERE "tenant_id" = $1 AND "connection_id" = $2 AND "cleared_at" IS NULL
     AND (("kind" = 'pla_missing' AND "due_at" < $4) OR ("kind" = 'pla_unconfirmed' AND "due_at" < $5))
  RETURNING "id"::text AS "id"`;

/** The in-app notifications of cleared alerts are resolved, so a re-opened alert notifies again (unread). */
const RESOLVE_NOTIFICATIONS_SQL = `UPDATE "user_notifications"
     SET "resolved_at" = $2, "updated_at" = $2, "row_version" = "row_version" + 1, "resolution" = 'completed'
   WHERE "tenant_id" = $1 AND "entity_type" = 'gateway_feed_alert' AND "entity_id" = ANY($3::uuid[])
     AND "resolved_at" IS NULL`;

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

/** The alerts a run cleared, by reason. */
export interface ClearedAlerts {
  conditionGone: number;
  agedOut: number;
}

/**
 * Sets `cleared_at = now` on the open alerts of the span whose condition no longer holds (`condition_gone`) and on
 * the open PLA alerts older than the span (`aged_out`), then resolves their notifications.
 */
export async function clearAlerts(
  manager: EntityManager,
  connection: MonitoredConnection,
  conditions: readonly FeedCondition[],
  span: FeedSpan,
): Promise<ClearedAlerts> {
  const { tenantId, connectionId } = connection;
  const { plaDueMinutes, confirmDueMinutes } = connection.monitoring;
  const from = span.from.getTime();
  const plaFrom = new Date(from + plaDueMinutes * MINUTE_MS);
  const confirmFrom = new Date(from + confirmDueMinutes * MINUTE_MS);
  // an UPDATE … RETURNING answers [rows, affected] through TypeORM's postgres driver
  const [gone] = await manager.query<[Array<{ id: string }>, number]>(
    CLEAR_SQL,
    [
      tenantId,
      connectionId,
      span.to,
      conditions.map((condition) => condition.dedupeKey),
      plaFrom,
      confirmFrom,
    ],
  );
  const [aged] = await manager.query<[Array<{ id: string }>, number]>(
    AGE_OUT_SQL,
    [tenantId, connectionId, span.to, plaFrom, confirmFrom],
  );
  const ids = [...gone, ...aged].map((row) => row.id);
  if (ids.length > 0) {
    await manager.query(RESOLVE_NOTIFICATIONS_SQL, [tenantId, span.to, ids]);
  }
  return { conditionGone: gone.length, agedOut: aged.length };
}
