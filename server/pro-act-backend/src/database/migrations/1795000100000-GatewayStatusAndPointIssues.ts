import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** The columns of `TenantScopedEntity`. */
const TENANT_COLUMNS =
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, `;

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

const POINT_ISSUES =
  `CREATE TABLE "gateway_point_issues" (${TENANT_COLUMNS}` +
  `"connection_id" uuid NOT NULL, "point" character varying(128) NOT NULL, ` +
  `"unit_code" character varying(64) NOT NULL, "issue" character varying(16) NOT NULL, ` +
  `"delivered_uom" character varying(16), "first_seen" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `"last_seen" TIMESTAMP WITH TIME ZONE NOT NULL, "samples" bigint NOT NULL DEFAULT 0, ` +
  `CONSTRAINT "UQ_gateway_point_issues" UNIQUE ("tenant_id", "connection_id", "point", "issue"), ` +
  `CONSTRAINT "CHK_gateway_point_issues_issue" CHECK ("issue" IN ('unmapped', 'uom_mismatch')), ` +
  `CONSTRAINT "PK_af54feb42bf0afda3f6d2ffddb6" PRIMARY KEY ("id"))`;

/** Each table with the `TenantScopedEntity` tenant index (TypeORM's generated name). */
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
    name: 'gateway_point_issues',
    create: POINT_ISSUES,
    tenantIndex: 'IDX_b23576cb3c42a874107d32efc5',
  },
];

/**
 * P3 3.3c (MQTT gateway intake, 06 §3.3–§3.4): `gateway_status`, the last known state of each gateway per connection
 * (heartbeat, Last Will, boot), and `gateway_point_issues`, the measurement points of a connection that are not bound
 * to a signal or arrive in another unit. Both adapter-owned, tenant-scoped with row-level security; their unique
 * keys start with `tenant_id` and serve the per-connection reads. Expand only: two new tables.
 */
export class GatewayStatusAndPointIssues1795000100000
  implements MigrationInterface
{
  name = 'GatewayStatusAndPointIssues1795000100000';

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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [...TABLES].reverse()) {
      await queryRunner.query(
        `DROP POLICY tenant_isolation ON "${table.name}"`,
      );
      await queryRunner.query(`DROP INDEX "public"."${table.tenantIndex}"`);
      await queryRunner.query(`DROP TABLE "${table.name}"`);
    }
  }
}
