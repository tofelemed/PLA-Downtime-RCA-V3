import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** `oee_codes` as `1791411016572-Baseline.ts:61` and `1791756800000-HierarchyMappingAndCodeLibraries.ts:185-191,221` left it. */
const RECREATE_OEE_CODES: readonly string[] = [
  `CREATE TABLE "oee_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(255) NOT NULL, "name" character varying(255) NOT NULL, "description" text, "category" character varying(100), "impact_type" character varying(50), "is_active" boolean NOT NULL DEFAULT true, "tenant_id" uuid, "organization_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "version" integer NOT NULL DEFAULT '1', "effective_from" TIMESTAMP WITH TIME ZONE, "effective_to" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_536c1d9ccef5ff5c263b4846e25" PRIMARY KEY ("id"))`,
  `ALTER TABLE "oee_codes" ADD CONSTRAINT "UQ_oee_codes_tenant_code" UNIQUE ("tenant_id", "code")`,
  `CREATE POLICY tenant_isolation ON "oee_codes" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
  `ALTER TABLE "oee_codes" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "oee_codes" FORCE ROW LEVEL SECURITY`,
];

/** The event columns, their foreign keys and indexes as `Baseline:712`, `EventRevisions:172`, `HierarchyMapping…:203,250`, `FkIndexes:7`, `ProductionEventsForeignKeyIndexes:18` created them. */
const RECREATE_EVENT_COLUMNS: readonly string[] = [
  `ALTER TABLE "production_events" ADD "oee_code_id" uuid`,
  `ALTER TABLE "production_events" ADD CONSTRAINT "FK_165571c3016f2aae50852324396" FOREIGN KEY ("oee_code_id") REFERENCES "oee_codes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `CREATE INDEX "IDX_production_events_oee_code" ON "production_events" ("oee_code_id") WHERE "oee_code_id" IS NOT NULL`,
  `ALTER TABLE "event_coding" ADD "oee_code_id" uuid`,
  `ALTER TABLE "event_coding" ADD "oee_code_version_id" uuid`,
  `ALTER TABLE "event_coding" ADD CONSTRAINT "FK_4e8136c698ead2d487411c64e4c" FOREIGN KEY ("oee_code_version_id") REFERENCES "code_versions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
  `CREATE INDEX IF NOT EXISTS "IDX_event_coding_oee_code_version_id" ON "event_coding" ("oee_code_version_id")`,
];

/**
 * P6 Task 6.4d (C07, decision 22): the OEE code library is deleted — the reason code's default OEE component
 * owns an event's OEE class — and `signals.cadence_seconds`, which nothing read, goes with it. Order: the event
 * columns (their FK and index first), the library's `code_versions` rows, the enum value (rebuilt as
 * `1795300200000`), the table, the signal column. `down` restores the structure only (D-P6-6): deleted codes,
 * versions and the values of the dropped columns do not come back.
 */
export class DropOeeCodesAndCadence1795300400000 implements MigrationInterface {
  name = 'DropOeeCodesAndCadence1795300400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_production_events_oee_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP CONSTRAINT "FK_165571c3016f2aae50852324396"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP COLUMN "oee_code_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_event_coding_oee_code_version_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "event_coding" DROP CONSTRAINT "FK_4e8136c698ead2d487411c64e4c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "event_coding" DROP COLUMN "oee_code_version_id", DROP COLUMN "oee_code_id"`,
    );
    await queryRunner.query(
      `DELETE FROM "code_versions" WHERE "library"::text = 'oee'`,
    );
    await rebuildLibraryKind(queryRunner, ['reason', 'impact']);
    await queryRunner.query(`DROP TABLE "oee_codes"`);
    await queryRunner.query(
      `ALTER TABLE "signals" DROP COLUMN "cadence_seconds"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "signals" ADD "cadence_seconds" integer`,
    );
    for (const sql of RECREATE_OEE_CODES) await queryRunner.query(sql);
    await rebuildLibraryKind(queryRunner, ['reason', 'impact', 'oee']);
    for (const sql of RECREATE_EVENT_COLUMNS) await queryRunner.query(sql);
  }
}

/** Rebuilds enum `code_library_kind` with `values`, as `1795300200000-DropLossCategoryAndFailureGroups.ts`. */
async function rebuildLibraryKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const list = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(
    `ALTER TYPE "code_library_kind" RENAME TO "code_library_kind_old"`,
  );
  await queryRunner.query(`CREATE TYPE "code_library_kind" AS ENUM(${list})`);
  await queryRunner.query(
    `ALTER TABLE "code_versions" ALTER COLUMN "library" TYPE "code_library_kind" USING "library"::"text"::"code_library_kind"`,
  );
  await queryRunner.query(`DROP TYPE "code_library_kind_old"`);
}
