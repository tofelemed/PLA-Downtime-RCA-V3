import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** The columns of `TenantScopedEntity`. */
const TENANT_COLUMNS =
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, `;

const ARRIVALS =
  `CREATE TABLE "gateway_feed_arrivals" (${TENANT_COLUMNS}` +
  `"connection_id" uuid NOT NULL, "message_type" character varying(32) NOT NULL, ` +
  `"unit_code" character varying(64) NOT NULL, "last_received_at" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `"last_published_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_event_id" character varying(96) NOT NULL, ` +
  `"messages" bigint NOT NULL DEFAULT 0, ` +
  `CONSTRAINT "UQ_gateway_feed_arrivals" UNIQUE ("tenant_id", "connection_id", "message_type", "unit_code"), ` +
  `CONSTRAINT "PK_41b0be3b08de3ba776be1bee98a" PRIMARY KEY ("id"))`;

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

const OPEN_ALERTS =
  `CREATE INDEX "IDX_gateway_feed_alerts_open" ON "gateway_feed_alerts" ("tenant_id", "connection_id") ` +
  `WHERE "cleared_at" IS NULL`;

/** Each table with the `TenantScopedEntity` tenant index (TypeORM's generated name). */
const TABLES: ReadonlyArray<{
  name: string;
  create: string;
  tenantIndex: string;
}> = [
  {
    name: 'gateway_feed_arrivals',
    create: ARRIVALS,
    tenantIndex: 'IDX_8601da5dd6cb06f93f6ff8763c',
  },
  {
    name: 'gateway_feed_alerts',
    create: ALERTS,
    tenantIndex: 'IDX_831dafc56459ccff3d98e2da05',
  },
];

/**
 * P3 3.7 (I15, gateway health and feed monitoring): `gateway_feed_arrivals`, the newest delivery per connection,
 * message type and unit (status rows use the unit code ''), and `gateway_feed_alerts`, one row per feed condition
 * (gateway offline, PLA missing for a shift, PLA left unconfirmed) keyed so a condition is raised once and cleared
 * when it is gone; open alerts are read through `IDX_gateway_feed_alerts_open`. Both adapter-owned, tenant-scoped
 * with row-level security; their unique keys start with `tenant_id`. Expand only: two new tables.
 */
export class GatewayFeedMonitoring1795000400000 implements MigrationInterface {
  name = 'GatewayFeedMonitoring1795000400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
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
    await queryRunner.query(OPEN_ALERTS);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_gateway_feed_alerts_open"`,
    );
    for (const table of [...TABLES].reverse()) {
      await queryRunner.query(
        `DROP POLICY tenant_isolation ON "${table.name}"`,
      );
      await queryRunner.query(`DROP INDEX "public"."${table.tenantIndex}"`);
      await queryRunner.query(`DROP TABLE "${table.name}"`);
    }
  }
}
