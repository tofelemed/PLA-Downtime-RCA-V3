import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** The columns of `TenantScopedEntity` (as in GatewayStatusAndPointIssues). */
const TENANT_COLUMNS =
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, `;

/** `gateway_point_issues` as GatewayStatusAndPointIssues1795000100000 created it. */
const POINT_ISSUES =
  `CREATE TABLE "gateway_point_issues" (${TENANT_COLUMNS}` +
  `"connection_id" uuid NOT NULL, "point" character varying(128) NOT NULL, ` +
  `"unit_code" character varying(64) NOT NULL, "issue" character varying(16) NOT NULL, ` +
  `"delivered_uom" character varying(16), "first_seen" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `"last_seen" TIMESTAMP WITH TIME ZONE NOT NULL, "samples" bigint NOT NULL DEFAULT 0, ` +
  `CONSTRAINT "UQ_gateway_point_issues" UNIQUE ("tenant_id", "connection_id", "point", "issue"), ` +
  `CONSTRAINT "CHK_gateway_point_issues_issue" CHECK ("issue" IN ('unmapped', 'uom_mismatch')), ` +
  `CONSTRAINT "PK_af54feb42bf0afda3f6d2ffddb6" PRIMARY KEY ("id"))`;

const TABLE = 'gateway_point_issues';
const TENANT_INDEX = 'IDX_b23576cb3c42a874107d32efc5';

/**
 * MQTT simplification T4 (owner decision 12 Dec 2026, plan `plans/MQTT_SIMPLIFICATION.md`): the `measurement` topic
 * is removed, so no gateway point is listed or bound any more and nothing writes or reads `gateway_point_issues`;
 * it is dropped with its rows (operational state only: unbound or mis-unit points). `measurement_samples` and
 * `signals` stay: recalculating old periods reads them. `down` recreates the table empty, as
 * GatewayStatusAndPointIssues and PointIssueResolvedAt left it.
 */
export class DropGatewayPointIssues1795946000000 implements MigrationInterface {
  name = 'DropGatewayPointIssues1795946000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(POINT_ISSUES);
    await queryRunner.query(
      `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD "resolved_at" TIMESTAMP WITH TIME ZONE`,
    );
  }
}
