import { MigrationInterface, QueryRunner } from 'typeorm';

const BASE = ['plan', 'profile_default'];
const WITH_EVIDENCE = [...BASE, 'evidence_transition', 'evidence_declared'];

/**
 * P5 Task 5.3b (P03): a product slice may come from evidence of the running product — a grade transition
 * (`evidence_transition`) or the product of the period's PLA message (`evidence_declared`). `down` maps rows of the
 * two values to `plan` when they carry a plan period, else `profile_default`, then rebuilds the enum without them.
 */
export class SliceEvidenceSources1795200200000 implements MigrationInterface {
  name = 'SliceEvidenceSources1795200200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await rebuildSliceSource(queryRunner, WITH_EVIDENCE);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "period_product_slices"
          SET "source" = CASE WHEN "plan_period_id" IS NOT NULL THEN 'plan' ELSE 'profile_default' END::"period_product_slice_source"
        WHERE "source"::text IN ('evidence_transition', 'evidence_declared')`,
    );
    await rebuildSliceSource(queryRunner, BASE);
  }
}

/**
 * Rebuilds enum `period_product_slice_source` with `values` (rename / create / retype / drop). Type names are
 * unqualified so the same SQL runs in `public` (dev) and `forge` (production export).
 */
async function rebuildSliceSource(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const list = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(
    `ALTER TYPE "period_product_slice_source" RENAME TO "period_product_slice_source_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "period_product_slice_source" AS ENUM(${list})`,
  );
  await queryRunner.query(
    `ALTER TABLE "period_product_slices" ALTER COLUMN "source" TYPE "period_product_slice_source" ` +
      `USING "source"::"text"::"period_product_slice_source"`,
  );
  await queryRunner.query(`DROP TYPE "period_product_slice_source_old"`);
}
