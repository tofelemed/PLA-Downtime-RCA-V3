import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const REMOVED_LIBRARIES = ['failure', 'loss_category'];
const DROPPED_TABLES = ['loss_category_defs', 'failure_code_groups'];

/** `loss_category_defs` and `failure_code_groups` as `1791756800000-HierarchyMappingAndCodeLibraries.ts` created them. */
const RECREATE: readonly string[] = [
  `CREATE TABLE "loss_category_defs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "code" character varying(50) NOT NULL, "name" character varying(255) NOT NULL, "description" text, "parent_id" uuid, "path" text, "level" integer NOT NULL DEFAULT '0', "report_order" integer NOT NULL DEFAULT '0', "version" integer NOT NULL DEFAULT '1', "effective_from" TIMESTAMP WITH TIME ZONE, "effective_to" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_loss_category_defs_tenant_code" UNIQUE ("tenant_id", "code"), CONSTRAINT "PK_58f8f76c344820a6cb3d6ed23ce" PRIMARY KEY ("id"))`,
  `CREATE INDEX "IDX_830758bdb0fa45d45b34d17938" ON "loss_category_defs" ("tenant_id") `,
  `CREATE INDEX "IDX_loss_category_defs_tenant_path" ON "loss_category_defs" ("tenant_id", "path") `,
  `CREATE INDEX "IDX_loss_category_defs_tenant_parent" ON "loss_category_defs" ("tenant_id", "parent_id") `,
  `CREATE TYPE "public"."failure_code_group_kind" AS ENUM('class', 'problem', 'cause', 'remedy')`,
  `CREATE TABLE "failure_code_groups" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "group_kind" "public"."failure_code_group_kind" NOT NULL, "code" character varying(50) NOT NULL, "name" character varying(255) NOT NULL, "description" text, "parent_id" uuid, "path" text, "level" integer NOT NULL DEFAULT '0', "version" integer NOT NULL DEFAULT '1', "effective_from" TIMESTAMP WITH TIME ZONE, "effective_to" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_failure_code_groups_tenant_kind_code" UNIQUE ("tenant_id", "group_kind", "code"), CONSTRAINT "PK_40cf6d405479f4279147894018f" PRIMARY KEY ("id"))`,
  `CREATE INDEX "IDX_4a07909a5653e70d2e5e883550" ON "failure_code_groups" ("tenant_id") `,
  `CREATE INDEX "IDX_failure_code_groups_tenant_path" ON "failure_code_groups" ("tenant_id", "path") `,
  `CREATE INDEX "IDX_failure_code_groups_tenant_parent" ON "failure_code_groups" ("tenant_id", "parent_id") `,
  `ALTER TABLE "loss_category_defs" ADD CONSTRAINT "FK_4e8e4ce35034eb1201676740eeb" FOREIGN KEY ("parent_id") REFERENCES "loss_category_defs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
  `ALTER TABLE "failure_code_groups" ADD CONSTRAINT "FK_2a89de98b2b8da866bdeb4ae537" FOREIGN KEY ("parent_id") REFERENCES "failure_code_groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
  `CREATE INDEX IF NOT EXISTS "IDX_failure_code_groups_parent_id" ON "failure_code_groups" ("parent_id")`,
  `CREATE INDEX IF NOT EXISTS "IDX_loss_category_defs_parent_id" ON "loss_category_defs" ("parent_id")`,
];

/**
 * P6 Task 6.4b (C07, decision 22): loss category definitions and failure code groups are deleted. Nothing
 * but the generic code-library routes read them; the failure dictionary (`failure_dictionary`) is a
 * separate table and stays. The 6.0 check found no row in either table and no loss line with a
 * `loss_category_def_id`, so no live data is lost. Their `code_versions` rows go first (no `event_coding`
 * foreign key points at them: only reason, impact and OEE versions are referenced), then `code_library_kind`
 * is rebuilt without the two libraries. `down` restores the structure only (tables, indexes, self-FKs, row
 * level security, enum values and the nullable column); deleted rows do not come back (D-P6-6).
 */
export class DropLossCategoryAndFailureGroups1795300200000
  implements MigrationInterface
{
  name = 'DropLossCategoryAndFailureGroups1795300200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "code_versions" WHERE "library"::text = ANY($1)`,
      [REMOVED_LIBRARIES],
    );
    const kept = (await libraryKinds(queryRunner)).filter(
      (value) => !REMOVED_LIBRARIES.includes(value),
    );
    await rebuildLibraryKind(queryRunner, kept);
    await queryRunner.query(
      `ALTER TABLE "loss_lines" DROP COLUMN "loss_category_def_id"`,
    );
    for (const table of DROPPED_TABLES) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
    await queryRunner.query(`DROP TYPE "public"."failure_code_group_kind"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const sql of RECREATE) await queryRunner.query(sql);
    for (const table of DROPPED_TABLES) {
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
    await queryRunner.query(
      `ALTER TABLE "loss_lines" ADD "loss_category_def_id" uuid`,
    );
    const current = await libraryKinds(queryRunner);
    await rebuildLibraryKind(queryRunner, [...current, ...REMOVED_LIBRARIES]);
  }
}

/** The values of `code_library_kind`, in their order. */
async function libraryKinds(queryRunner: QueryRunner): Promise<string[]> {
  const rows = (await queryRunner.query(
    `SELECT e.enumlabel AS "value" FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'code_library_kind' ORDER BY e.enumsortorder`,
  )) as Array<{ value: string }>;
  return rows.map((row) => row.value);
}

/**
 * Rebuilds enum `code_library_kind` with `values` (rename / create / retype / drop, as
 * `policy-kind-enum.ts`); the column type change rebuilds `UQ_code_versions_library_code_version`.
 */
async function rebuildLibraryKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const list = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(
    `ALTER TYPE "public"."code_library_kind" RENAME TO "code_library_kind_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "public"."code_library_kind" AS ENUM(${list})`,
  );
  await queryRunner.query(
    `ALTER TABLE "code_versions" ALTER COLUMN "library" TYPE "public"."code_library_kind" USING "library"::"text"::"public"."code_library_kind"`,
  );
  await queryRunner.query(`DROP TYPE "public"."code_library_kind_old"`);
}
