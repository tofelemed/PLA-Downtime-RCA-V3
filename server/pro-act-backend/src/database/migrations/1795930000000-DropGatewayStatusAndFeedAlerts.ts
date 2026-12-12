import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** The columns of `TenantScopedEntity` (as in GatewayStatusAndPointIssues and GatewayFeedMonitoring). */
const TENANT_COLUMNS =
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, `;

/** `gateway_status` as GatewayStatusAndPointIssues1795000100000 created it. */
const STATUS =
  `CREATE TABLE "gateway_status" (${TENANT_COLUMNS}` +
  `"connection_id" uuid NOT NULL, "gateway_id" character varying(64) NOT NULL, ` +
  `"boot_id" character varying(64) NOT NULL, "state" character varying(8) NOT NULL, ` +
  `"published_at" TIMESTAMP WITH TIME ZONE NOT NULL, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `"heartbeat_interval_s" integer NOT NULL, "pi_connected" boolean, "buffered_messages" integer, ` +
  `"offline_since" TIMESTAMP WITH TIME ZONE, ` +
  `CONSTRAINT "UQ_gateway_status_connection_gateway" UNIQUE ("tenant_id", "connection_id", "gateway_id"), ` +
  `CONSTRAINT "CHK_gateway_status_state" CHECK ("state" IN ('ONLINE', 'OFFLINE')), ` +
  `CONSTRAINT "CHK_gateway_status_heartbeat_interval" CHECK ("heartbeat_interval_s" BETWEEN 10 AND 300), ` +
  `CONSTRAINT "PK_3fad99daa0493fa47886158bc8a" PRIMARY KEY ("id"))`;

/** `gateway_feed_alerts` as GatewayFeedMonitoring1795000400000 created it. */
const ALERTS =
  `CREATE TABLE "gateway_feed_alerts" (${TENANT_COLUMNS}` +
  `"connection_id" uuid NOT NULL, "kind" character varying(24) NOT NULL, ` +
  `"dedupe_key" character varying(200) NOT NULL, "unit_code" character varying(64) NOT NULL, ` +
  `"production_date" date, "shift_name" character varying(64), "event_id" uuid, ` +
  `"gateway_id" character varying(64), "due_at" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `"raised_at" TIMESTAMP WITH TIME ZONE NOT NULL, "cleared_at" TIMESTAMP WITH TIME ZONE, ` +
  `"detail" jsonb NOT NULL DEFAULT '{}', ` +
  `CONSTRAINT "UQ_gateway_feed_alerts_key" UNIQUE ("tenant_id", "connection_id", "dedupe_key"), ` +
  `CONSTRAINT "CHK_gateway_feed_alerts_kind" CHECK ("kind" IN ('gateway_offline', 'pla_missing', 'pla_unconfirmed')), ` +
  `CONSTRAINT "PK_6fd847fd86a062ddb4e8ada25c4" PRIMARY KEY ("id"))`;

/** The open-alert keyset index as OpenQuarantineAndAlertIndexes1795000900000 left it. */
const ALERTS_OPEN_RAISED =
  `CREATE INDEX "IDX_gateway_feed_alerts_open_raised" ON "gateway_feed_alerts" ` +
  `("tenant_id", "connection_id", "raised_at", "id") WHERE "cleared_at" IS NULL`;

/** Each dropped table with the `TenantScopedEntity` tenant index (TypeORM's generated name). */
const TABLES: ReadonlyArray<{
  name: string;
  create: string;
  tenantIndex: string;
}> = [
  {
    name: 'gateway_status',
    create: STATUS,
    tenantIndex: 'IDX_16e109b0f286f0204836de3a46',
  },
  {
    name: 'gateway_feed_alerts',
    create: ALERTS,
    tenantIndex: 'IDX_831dafc56459ccff3d98e2da05',
  },
];

/**
 * MQTT simplification T1 (owner decision 12 Dec 2026, plan `plans/MQTT_SIMPLIFICATION.md`): the `status` topic
 * (gateway heartbeat), the feed monitor and its alerts are removed, so nothing writes or reads `gateway_status` or
 * `gateway_feed_alerts` any more; both are dropped with their rows (gateway heartbeats and feed alerts, operational
 * state only). `gateway_feed_arrivals` stays: it gives the connection view its last message per type. The
 * `feed_*` notification kinds stay in the `user_notifications` CHECK for the rows that exist. `down` recreates both
 * tables empty, as GatewayStatusAndPointIssues, GatewayFeedMonitoring and OpenQuarantineAndAlertIndexes left them.
 */
export class DropGatewayStatusAndFeedAlerts1795930000000
  implements MigrationInterface
{
  name = 'DropGatewayStatusAndFeedAlerts1795930000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`DROP TABLE "${table.name}"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(table.create);
      await queryRunner.query(
        `CREATE INDEX "${table.tenantIndex}" ON "${table.name}" ("tenant_id") `,
      );
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON "${table.name}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table.name}" ENABLE ROW LEVEL SECURITY`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table.name}" FORCE ROW LEVEL SECURITY`,
      );
    }
    await queryRunner.query(ALERTS_OPEN_RAISED);
  }
}
