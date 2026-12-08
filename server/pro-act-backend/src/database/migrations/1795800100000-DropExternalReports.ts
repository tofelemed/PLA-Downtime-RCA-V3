import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLES = [
  'external_production_reports',
  'source_status_mappings',
] as const;

/** The two tables as the schema held them before P8 (captured from the migrated schema, 8 Dec 2026). */
const RECREATE: readonly string[] = [
  `CREATE TYPE "external_production_report_state" AS ENUM ('current', 'superseded')`,
  `CREATE TABLE "external_production_reports" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "connection_id" uuid, "external_report_id" character varying(128) NOT NULL, "external_revision" character varying(64) NOT NULL, "site_id" uuid NOT NULL, "local_production_date" date NOT NULL, "timezone" character varying(64) NOT NULL, "utc_start" TIMESTAMP WITH TIME ZONE NOT NULL, "utc_end" TIMESTAMP WITH TIME ZONE NOT NULL, "lines" jsonb NOT NULL, "basis" character varying(8) NOT NULL, "source_status" character varying(64) NOT NULL, "certified_eligible" boolean NOT NULL, "approved_at_source" TIMESTAMP WITH TIME ZONE, "evidence_ref" text, "state" "external_production_report_state" NOT NULL DEFAULT 'current', "superseded_by_id" uuid, "imported_at" TIMESTAMP WITH TIME ZONE NOT NULL, "imported_by" uuid, "source_system" character varying(64) NOT NULL DEFAULT 'import', "status_mapping_id" uuid, "source_figures" jsonb, CONSTRAINT "CHK_external_production_reports_window" CHECK ("utc_end" > "utc_start"), CONSTRAINT "PK_a55512bb35a39d793893aa82c87" PRIMARY KEY ("id"), CONSTRAINT "UQ_external_production_reports_revision" UNIQUE ("tenant_id", "external_report_id", "external_revision"))`,
  `CREATE TABLE "source_status_mappings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "source_system" character varying(64) NOT NULL, "version" integer NOT NULL, "statuses" jsonb NOT NULL, "effective_from" TIMESTAMP WITH TIME ZONE NOT NULL, "effective_to" TIMESTAMP WITH TIME ZONE, "state" character varying(16) NOT NULL DEFAULT 'draft', "approved_by" uuid, "approved_at" TIMESTAMP WITH TIME ZONE, "notes" text, "retired_by" uuid, "retired_at" TIMESTAMP WITH TIME ZONE, "retirement_reason" text, CONSTRAINT "CHK_source_status_mappings_effective" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from"), CONSTRAINT "CHK_source_status_mappings_state" CHECK ("state" IN ('draft', 'approved', 'retired')), CONSTRAINT "PK_954d690256ab55e3de08ff36410" PRIMARY KEY ("id"), CONSTRAINT "UQ_source_status_mappings_version" UNIQUE ("tenant_id", "source_system", "version"))`,
  `CREATE INDEX "IDX_3bb69dab6cb26d5d09cdb139fd" ON "external_production_reports" ("tenant_id")`,
  `CREATE INDEX "IDX_external_production_reports_connection_date" ON "external_production_reports" ("tenant_id", "connection_id", "local_production_date")`,
  `CREATE INDEX "IDX_external_production_reports_site" ON "external_production_reports" ("site_id")`,
  `CREATE INDEX "IDX_external_production_reports_site_date" ON "external_production_reports" ("tenant_id", "site_id", "local_production_date")`,
  `CREATE INDEX "IDX_external_production_reports_window" ON "external_production_reports" ("tenant_id", "utc_start")`,
  `CREATE INDEX "IDX_887fc92f512228d4860e341404" ON "source_status_mappings" ("tenant_id")`,
  `CREATE INDEX "IDX_approval_inbox_source_status_mappings" ON "source_status_mappings" ("tenant_id", "created_at", "id") WHERE "state" = 'draft'`,
  `CREATE INDEX "IDX_source_status_mappings_lookup" ON "source_status_mappings" ("tenant_id", "source_system", "effective_from")`,
  `ALTER TABLE "external_production_reports" ADD CONSTRAINT "FK_external_production_reports_site" FOREIGN KEY ("site_id") REFERENCES "sites"("id") ON DELETE RESTRICT`,
];

/**
 * Deletes external production reports, their CSV import and the source status rules (P8 8.1b, I17 moot). up fails
 * every queued or running `report_import` job (REPORT_IMPORT_REMOVED), then drops both tables and the report state
 * type. down restores the empty structure (tables, keys, checks, indexes, foreign key, the tenant row-level security
 * policy; grants come from the schema's default privileges); the failed jobs stay failed and the rows (8.0 on the dev
 * database: external_production_reports 0, source_status_mappings 2, report_import jobs 0) are lost.
 */
export class DropExternalReports1795800100000 implements MigrationInterface {
  name = 'DropExternalReports1795800100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "actuals_jobs" SET "state" = 'failed', "error_code" = 'REPORT_IMPORT_REMOVED', "error_message" = 'External report import was removed (Phase 8)', "finished_at" = now(), "lease_owner" = NULL, "lease_expiry" = NULL WHERE "kind" = 'report_import' AND "state" IN ('queued', 'running')`,
    );
    for (const table of TABLES) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
    await queryRunner.query(`DROP TYPE "external_production_report_state"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const sql of RECREATE) await queryRunner.query(sql);
    for (const table of TABLES) {
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON "${table}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`,
      );
    }
  }
}
