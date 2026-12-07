import { ReplayService } from '../../../src/intake/replay/replay.service';
import { AccountingWorld } from './accounting-world';

/** A production event row as the gateway specs read it (numeric columns as numbers, enums as text). */
export interface GatewayEventRow {
  id: string;
  tenant_id: string;
  event_id: string;
  unit_id: string;
  asset_id: string | null;
  reason_code_id: string | null;
  reason_weights: Array<{ reasonCodeId: string; weight: string }> | null;
  source: string | null;
  physical_type: string;
  physical_state: string;
  coding_state: string;
  schedule_class: string;
  oee_component: string;
  impact_mode: string;
  impact_fraction: number | null;
  quantity: number | null;
  quantity_uom: string | null;
  start_time: Date;
  end_time: Date | null;
  duration_seconds: number | null;
  retracted_at: Date | null;
  declared_figures: Record<string, unknown> | null;
  description: string | null;
  source_connection_id: string | null;
  source_event_revision: number | null;
  source_content_hash: string | null;
  current_source_revision: number;
  duplicate_deliveries: number;
}

/** An `ingestion_exceptions` row. */
export interface GatewayExceptionRow {
  id: string;
  connection_id: string;
  source_object_id: string;
  error_code: string;
  detail: Record<string, unknown>;
  occurrences: number;
}

/** A `measurement_samples` row of a gateway point (value as numeric text, quality as text). */
export interface GatewaySampleRow {
  observed_at: Date;
  value: string | null;
  state_name: string | null;
  quality: string;
  quality_flags: string[] | null;
  source_revision: string;
}

/** A `gateway_point_issues` row (`samples` is a bigint, delivered as text). */
export interface GatewayPointIssueRow {
  connection_id: string;
  point: string;
  unit_code: string;
  issue: string;
  delivered_uom: string | null;
  first_seen: Date;
  last_seen: Date;
  samples: string;
}

/** A `gateway_status` row. */
export interface GatewayStatusRow {
  connection_id: string;
  gateway_id: string;
  boot_id: string;
  state: string;
  published_at: Date;
  received_at: Date;
  heartbeat_interval_s: number;
  pi_connected: boolean | null;
  buffered_messages: number | null;
  offline_since: Date | null;
}

/** A `gateway_feed_alerts` row (P3 3.7; `production_date` as `YYYY-MM-DD` text). */
export interface GatewayAlertRow {
  connection_id: string;
  kind: string;
  dedupe_key: string;
  unit_code: string;
  production_date: string | null;
  shift_name: string | null;
  gateway_id: string | null;
  due_at: Date;
  raised_at: Date;
  cleared_at: Date | null;
}

/** One `event_coding` revision of an event (author null = the connector or the system). */
export interface GatewayCodingRow {
  revision: number;
  reason_code_id: string | null;
  reason_weights: Array<{ reasonCodeId: string; weight: string }> | null;
  author_id: string | null;
  reason: string | null;
}

/** One `event_review_items` row of an event. */
export interface GatewayReviewItemRow {
  kind: string;
  field: string | null;
  state: string;
}

const EVENT_COLUMNS = `e."id", e."tenant_id", e."event_id", e."unit_id", e."asset_id", e."reason_code_id",
  e."reason_weights", e."source",
  e."physical_type"::text AS "physical_type", e."physical_state"::text AS "physical_state",
  e."coding_state"::text AS "coding_state", e."schedule_class"::text AS "schedule_class",
  e."oee_component"::text AS "oee_component", e."impact_mode"::text AS "impact_mode",
  e."impact_fraction"::float8 AS "impact_fraction", e."quantity"::float8 AS "quantity", e."quantity_uom",
  e."start_time", e."end_time", e."duration_seconds"::float8 AS "duration_seconds", e."retracted_at", e."declared_figures", e."description",
  e."source_connection_id", e."source_event_revision", e."source_content_hash",
  e."current_source_revision", e."duplicate_deliveries"`;

/**
 * The row readers of the MQTT gateway integration specs (P3; `GatewayWorld` adds the setup and the delivery). Later
 * tasks add theirs here. Test data only.
 */
export class GatewayWorldReads extends AccountingWorld {
  /** The events of a source id (`pla:<event_id>` / `downtime:<event_id>`), every connection, oldest first. */
  events(eventId: string): Promise<GatewayEventRow[]> {
    return this.rows<GatewayEventRow>(
      `SELECT ${EVENT_COLUMNS} FROM "production_events" e WHERE e."event_id" = $1 ORDER BY e."created_at", e."id"`,
      [eventId],
    );
  }

  /** `source_facts` of the event's newest source revision (null when it has none). */
  async latestSourceFacts(
    eventRowId: string,
  ): Promise<Record<string, unknown> | null> {
    const [row] = await this.rows<{ source_facts: Record<string, unknown> }>(
      `SELECT "source_facts" FROM "event_revisions"
        WHERE "event_id" = $1 AND "kind" = 'source' ORDER BY "revision" DESC LIMIT 1`,
      [eventRowId],
    );
    return row?.source_facts ?? null;
  }

  /** Open quarantine rows of tenant A with `code`, oldest first. */
  openExceptions(code: string): Promise<GatewayExceptionRow[]> {
    return this.rows<GatewayExceptionRow>(
      `SELECT "id", "connection_id", "source_object_id", "error_code"::text AS "error_code", "detail", "occurrences"
         FROM "ingestion_exceptions"
        WHERE "tenant_id" = $1 AND "error_code" = $2 AND "state" = 'open' ORDER BY "first_seen", "id"`,
      [this.world.tenantA, code],
    );
  }

  /** The raw outcomes of a source object (`accepted`, `revision`, `stale`, …), oldest first. */
  async rawOutcomes(sourceObjectId: string): Promise<string[]> {
    const rows = await this.rows<{ outcome: string }>(
      `SELECT "outcome"::text AS "outcome" FROM "raw_observations"
        WHERE "tenant_id" = $1 AND "source_object_id" = $2 ORDER BY "received_at", "id"`,
      [this.world.tenantA, sourceObjectId],
    );
    return rows.map((row) => row.outcome);
  }

  /** Replays one quarantine row (`resolve` with `action: replay`, 202) and runs the replay worker. */
  async replayException(id: string): Promise<void> {
    await this.post(`ingestion-exceptions/${id}/resolve`, {
      action: 'replay',
      reason: 'code bound',
    }).expect(202);
    await this.app.get(ReplayService).runPending('gateway-world');
  }

  /**
   * The samples of a gateway point (`signals.source_key`) of tenant A: the newest row per `observed_at` (an edited
   * value is a new row, never an update), ordered by `observed_at`. Named apart from the actuals world's
   * `samples(signalId, base, points)` writer.
   */
  storedSamples(point: string): Promise<GatewaySampleRow[]> {
    return this.rows<GatewaySampleRow>(
      `SELECT DISTINCT ON (m."observed_at") m."observed_at", m."value"::text AS "value", m."state_name",
              m."quality"::text AS "quality", m."quality_flags", m."source_revision"
         FROM "measurement_samples" m JOIN "signals" s ON s."id" = m."signal_id"
        WHERE s."tenant_id" = $1 AND s."source_key" = $2
        ORDER BY m."observed_at", m."inserted_at" DESC, m."id" DESC`,
      [this.world.tenantA, point],
    );
  }

  /** The open point issues of tenant A (unbound points, unit mismatches), by point and issue. */
  pointIssues(): Promise<GatewayPointIssueRow[]> {
    return this.rows<GatewayPointIssueRow>(
      `SELECT "connection_id", "point", "unit_code", "issue", "delivered_uom", "first_seen", "last_seen",
              "samples"::text AS "samples"
         FROM "gateway_point_issues" WHERE "tenant_id" = $1 AND "resolved_at" IS NULL
        ORDER BY "point", "issue", "connection_id"`,
      [this.world.tenantA],
    );
  }

  /** The one stored status of a gateway of tenant A, on `connectionId` when given (throws unless exactly one). */
  async gatewayStatus(
    gatewayId: string,
    connectionId: string | null = null,
  ): Promise<GatewayStatusRow> {
    const rows = await this.rows<GatewayStatusRow>(
      `SELECT "connection_id", "gateway_id", "boot_id", "state", "published_at", "received_at",
              "heartbeat_interval_s", "pi_connected", "buffered_messages", "offline_since"
         FROM "gateway_status"
        WHERE "tenant_id" = $1 AND "gateway_id" = $2 AND ($3::uuid IS NULL OR "connection_id" = $3::uuid)`,
      [this.world.tenantA, gatewayId, connectionId],
    );
    if (rows.length !== 1) {
      throw new Error(`${rows.length} gateway_status rows for ${gatewayId}`);
    }
    return rows[0];
  }

  /** The feed alerts of tenant A whose dedupe key starts with `keyPrefix`, open and cleared, oldest first (P3 3.7). */
  alerts(keyPrefix: string): Promise<GatewayAlertRow[]> {
    return this.rows<GatewayAlertRow>(
      `SELECT "connection_id", "kind", "dedupe_key", "unit_code", to_char("production_date", 'YYYY-MM-DD') AS "production_date",
              "shift_name", "gateway_id", "due_at", "raised_at", "cleared_at"
         FROM "gateway_feed_alerts"
        WHERE "tenant_id" = $1 AND starts_with("dedupe_key", $2) ORDER BY "raised_at", "dedupe_key"`,
      [this.world.tenantA, keyPrefix],
    );
  }

  /** The coding history of an event row, oldest first (P3 3.4, N1). */
  codings(eventRowId: string): Promise<GatewayCodingRow[]> {
    return this.rows<GatewayCodingRow>(
      `SELECT "revision", "reason_code_id", "reason_weights", "author_id", "reason"
         FROM "event_coding" WHERE "event_id" = $1 ORDER BY "revision"`,
      [eventRowId],
    );
  }

  /** The review items of an event row, oldest first. */
  reviewItems(eventRowId: string): Promise<GatewayReviewItemRow[]> {
    return this.rows<GatewayReviewItemRow>(
      `SELECT "kind"::text AS "kind", "field", "state"::text AS "state"
         FROM "event_review_items" WHERE "event_id" = $1 ORDER BY "created_at", "id"`,
      [eventRowId],
    );
  }

  async partitionExists(name: string): Promise<boolean> {
    const [row] = await this.rows<{ present: boolean }>(
      `SELECT to_regclass($1) IS NOT NULL AS "present"`,
      [`public.${name}`],
    );
    return row?.present ?? false;
  }
}
