import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** Dropped in foreign-key order (links and manifests first, connections last). */
const TABLES = [
  'pi_sync_job_links',
  'pi_page_manifests',
  'pi_open_frames',
  'pi_sync_watermarks',
  'pi_sync_jobs',
  'pi_connections',
] as const;

/** The six tables as the schema held them before P8 (captured from the migrated schema, 8 Dec 2026). */
const RECREATE: readonly string[] = [
  `CREATE TABLE "pi_connections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenant_id" uuid, "organization_id" character varying(36), "connection_name" character varying(255) NOT NULL, "pi_web_api_url" character varying(500) NOT NULL, "username" character varying(255), "password_encrypted" text, "af_database_path" character varying(500), "connection_config" text, "is_active" boolean NOT NULL DEFAULT true, "last_sync_time" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_40888c881beaf673504c899a8d5" PRIMARY KEY ("id"))`,
  `CREATE TABLE "pi_sync_jobs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenant_id" uuid, "organization_id" character varying(36), "job_name" character varying(255), "job_type" character varying(100), "schedule" character varying(255), "last_run_time" TIMESTAMP WITH TIME ZONE, "next_run_time" TIMESTAMP WITH TIME ZONE, "status" character varying(50), "error_message" text, "job_config" text, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_f851c487ed5d4feda4b0e8935fe" PRIMARY KEY ("id"))`,
  `CREATE TABLE "pi_sync_watermarks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenant_id" uuid, "organization_id" character varying(36), "sync_type" character varying(100), "last_sync_timestamp" TIMESTAMP WITH TIME ZONE, "last_sync_marker" character varying(255), "sync_status" character varying(50), CONSTRAINT "PK_8265039f1043d909c7e2b99875f" PRIMARY KEY ("id"))`,
  `CREATE TABLE "pi_open_frames" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "connection_id" uuid NOT NULL, "web_id" text NOT NULL, "start_time" TIMESTAMP WITH TIME ZONE NOT NULL, "raw_end_time" text, "last_polled_at" TIMESTAMP WITH TIME ZONE, "first_seen" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_08b129fae6af357741cca7746f6" PRIMARY KEY ("id"), CONSTRAINT "UQ_pi_open_frames_connection_web_id" UNIQUE ("connection_id", "web_id"))`,
  `CREATE TABLE "pi_page_manifests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "job_id" uuid NOT NULL, "window_start" TIMESTAMP WITH TIME ZONE NOT NULL, "window_end" TIMESTAMP WITH TIME ZONE NOT NULL, "page_index" integer NOT NULL, "start_index" integer NOT NULL, "item_count" integer, "outcome" character varying(16) NOT NULL, "attempts" integer NOT NULL DEFAULT 1, "error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3e357eb62ca124f225fe223bdd8" PRIMARY KEY ("id"), CONSTRAINT "UQ_pi_page_manifests_job_window_page" UNIQUE ("job_id", "window_start", "window_end", "page_index"))`,
  `CREATE TABLE "pi_sync_job_links" ("pi_sync_job_id" uuid NOT NULL, "tenant_id" uuid NOT NULL, "ingestion_job_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_39f1f21950ed2ad2d7e5f8ab845" PRIMARY KEY ("pi_sync_job_id"))`,
  `CREATE INDEX "IDX_03bc03f60cf3ead27d2290f93c" ON "pi_sync_jobs" ("tenant_id")`,
  `CREATE INDEX "IDX_0a60561d49d2defb80153b5a3c" ON "pi_connections" ("organization_id")`,
  `CREATE INDEX "IDX_3b38ccc53896cd40077d5c23be" ON "pi_sync_watermarks" ("organization_id")`,
  `CREATE INDEX "IDX_41870904cacc3982b156128bb6" ON "pi_sync_jobs" ("organization_id")`,
  `CREATE INDEX "IDX_560a5a557df886c4a8a15d840e" ON "pi_connections" ("created_at")`,
  `CREATE INDEX "IDX_68e74a0ab6e2aa327b5c0fe677" ON "pi_sync_watermarks" ("tenant_id")`,
  `CREATE INDEX "IDX_7c1ca69fdcb693137f615eafab" ON "pi_sync_watermarks" ("created_at")`,
  `CREATE INDEX "IDX_bb56578ccb47df6ef52551b1ad" ON "pi_sync_jobs" ("created_at")`,
  `CREATE INDEX "IDX_dc14cf1cea5a5b8eb72f6d95b3" ON "pi_connections" ("tenant_id")`,
  `CREATE INDEX "IDX_pi_open_frames_connection_polled" ON "pi_open_frames" ("connection_id", "last_polled_at")`,
  `CREATE INDEX "IDX_pi_page_manifests_tenant" ON "pi_page_manifests" ("tenant_id")`,
  `CREATE INDEX "IDX_pi_sync_job_links_ingestion_job" ON "pi_sync_job_links" ("ingestion_job_id")`,
  `ALTER TABLE "pi_sync_jobs" ADD CONSTRAINT "FK_03bc03f60cf3ead27d2290f93ce" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
  `ALTER TABLE "pi_sync_job_links" ADD CONSTRAINT "FK_39f1f21950ed2ad2d7e5f8ab845" FOREIGN KEY ("pi_sync_job_id") REFERENCES "pi_sync_jobs"("id") ON DELETE CASCADE`,
  `ALTER TABLE "pi_sync_watermarks" ADD CONSTRAINT "FK_68e74a0ab6e2aa327b5c0fe677b" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
  `ALTER TABLE "pi_sync_job_links" ADD CONSTRAINT "FK_6a426a3477b8386a211fd100bf7" FOREIGN KEY ("ingestion_job_id") REFERENCES "ingestion_jobs"("id") ON DELETE CASCADE`,
  `ALTER TABLE "pi_page_manifests" ADD CONSTRAINT "FK_6f4de7ac39c3d3cda159aad6073" FOREIGN KEY ("job_id") REFERENCES "ingestion_jobs"("id") ON DELETE CASCADE`,
  `ALTER TABLE "pi_open_frames" ADD CONSTRAINT "FK_b65aa7f6d6c1f6338c39ca15fca" FOREIGN KEY ("connection_id") REFERENCES "integration_connections"("id") ON DELETE CASCADE`,
  `ALTER TABLE "pi_connections" ADD CONSTRAINT "FK_dc14cf1cea5a5b8eb72f6d95b3f" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
];

/**
 * Drops the PI connector's tables (owner decision 13, P8 8.1a; I14 moot). down restores the empty structure (tables,
 * keys, indexes, foreign keys and the tenant row-level security policy; grants come from the schema's default
 * privileges); their rows (8.0 on the dev database: pi_page_manifests 22,710, pi_open_frames 1, the others 0) are lost.
 */
export class DropPiTables1795800000000 implements MigrationInterface {
  name = 'DropPiTables1795800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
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
