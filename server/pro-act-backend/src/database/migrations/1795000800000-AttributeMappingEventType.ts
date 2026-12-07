import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P3 phase fix wave (3.11, ruling I1): a versioned attribute mapping may name the template's event type (a catalog
 * event type), so a frame quarantined `unknown_template` (D13) is mapped in-app and replayed before the 30-day
 * irrecoverable mark. One nullable column (null = the catalog's or legacy mapping's event type); existing versions
 * keep null. No index (read with its row, never filtered).
 */
export class AttributeMappingEventType1795000800000
  implements MigrationInterface
{
  name = 'AttributeMappingEventType1795000800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attribute_mapping_versions" ADD COLUMN IF NOT EXISTS "event_type" character varying(64) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attribute_mapping_versions" DROP COLUMN IF EXISTS "event_type"`,
    );
  }
}
