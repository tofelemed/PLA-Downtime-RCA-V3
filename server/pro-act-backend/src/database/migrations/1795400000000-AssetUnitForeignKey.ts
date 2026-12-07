import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P7 7.1 (F12): an asset belongs to a real unit of its plant. `tenant_id` is filled from the unit where it is NULL;
 * an asset whose `unit_id` names no unit of its plant stops the migration with up to 50 ids named. Then `unit_id`
 * becomes `uuid` with `FK_assets_unit` (ON DELETE RESTRICT) and its own index, and `tenant_id` becomes NOT NULL.
 * No view reads `assets` (7.0 fact m), so none is dropped and recreated. `down` restores varchar(36) and nullable.
 */
export class AssetUnitForeignKey1795400000000 implements MigrationInterface {
  name = 'AssetUnitForeignKey1795400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "assets" a SET "tenant_id" = u."tenant_id"
         FROM "units" u
        WHERE a."tenant_id" IS NULL AND u."id"::text = lower(btrim(a."unit_id"))`,
    );
    await queryRunner.query(`
      DO $$
      DECLARE orphans text;
      BEGIN
        SELECT string_agg(o."id"::text, ', ') INTO orphans FROM (
          SELECT a."id" FROM "assets" a
           WHERE NOT EXISTS (SELECT 1 FROM "units" u
                              WHERE u."id"::text = lower(btrim(a."unit_id")) AND u."tenant_id" = a."tenant_id")
           ORDER BY a."id" LIMIT 50) o;
        IF orphans IS NOT NULL THEN
          RAISE EXCEPTION 'assets without a unit of their plant: %', orphans;
        END IF;
      END $$`);
    await queryRunner.query(
      `ALTER TABLE "assets" ALTER COLUMN "unit_id" TYPE uuid USING lower(btrim("unit_id"))::uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" ALTER COLUMN "tenant_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" ADD CONSTRAINT "FK_assets_unit" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_assets_unit" ON "assets" ("unit_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_assets_unit"`);
    await queryRunner.query(
      `ALTER TABLE "assets" DROP CONSTRAINT "FK_assets_unit"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" ALTER COLUMN "unit_id" TYPE character varying(36) USING "unit_id"::text`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" ALTER COLUMN "tenant_id" DROP NOT NULL`,
    );
  }
}
