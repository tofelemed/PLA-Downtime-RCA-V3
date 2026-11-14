import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Owner decision D24 (14 Nov 2026, page 57 Ask 57.1 (a)): a draft of source status rules can be retired with a reason by
 * its author or a source owner. Three nullable columns keep who, when and why; the existing `retired` state is used.
 * No index (never filtered); existing rows stay as they are.
 */
export class SourceStatusMappingRetire1794681634056
  implements MigrationInterface
{
  name = 'SourceStatusMappingRetire1794681634056';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" ADD COLUMN IF NOT EXISTS "retired_by" uuid NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" ADD COLUMN IF NOT EXISTS "retired_at" timestamptz NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" ADD COLUMN IF NOT EXISTS "retirement_reason" text NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" DROP COLUMN IF EXISTS "retirement_reason"`,
    );
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" DROP COLUMN IF EXISTS "retired_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "source_status_mappings" DROP COLUMN IF EXISTS "retired_by"`,
    );
  }
}
