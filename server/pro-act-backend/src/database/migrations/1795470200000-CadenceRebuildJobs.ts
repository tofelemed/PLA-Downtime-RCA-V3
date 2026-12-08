import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'cadence_rebuild_jobs';
const TENANT_INDEX = 'IDX_85af9b0cbf16f2e84270f4406b';

const CREATE =
  `CREATE TABLE "${TABLE}" (` +
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
  `"request_id" uuid NOT NULL, "unit_id" uuid NOT NULL, ` +
  `"state" character varying(16) NOT NULL DEFAULT 'queued', "reason" text, "result" jsonb, ` +
  `"error_code" character varying(64), "error_message" text, "requested_by" uuid, "lease_owner" text, ` +
  `"lease_expiry" TIMESTAMP WITH TIME ZONE, "attempts" integer NOT NULL DEFAULT '0', ` +
  `"finished_at" TIMESTAMP WITH TIME ZONE, ` +
  `CONSTRAINT "CHK_cadence_rebuild_jobs_state" CHECK ("state" IN ('queued', 'running', 'completed', 'failed')), ` +
  `CONSTRAINT "PK_51b189bf46c0d0a9ee9f717875e" PRIMARY KEY ("id"))`;

/**
 * P7 perf C (narrows D-P4-6): `cadence_rebuild_jobs`, a PLA cadence approval whose rebuild is above
 * `CADENCE_REBUILD_SYNC_MAX_EVENTS` / `CADENCE_REBUILD_SYNC_MAX_DAYS`, claimed by the worker under a lease. Tenant-scoped
 * with row-level security; the request index starts with `tenant_id`; the worker claims by (state, created_at).
 * Expand only: one new table.
 */
export class CadenceRebuildJobs1795470200000 implements MigrationInterface {
  name = 'CadenceRebuildJobs1795470200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(CREATE);
    await queryRunner.query(
      `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cadence_rebuild_jobs_state_created" ON "${TABLE}" ("state", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cadence_rebuild_jobs_request" ON "${TABLE}" ("tenant_id", "request_id") `,
    );
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY tenant_isolation ON "${TABLE}"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cadence_rebuild_jobs_request"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cadence_rebuild_jobs_state_created"`,
    );
    await queryRunner.query(`DROP INDEX "public"."${TENANT_INDEX}"`);
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
  }
}
