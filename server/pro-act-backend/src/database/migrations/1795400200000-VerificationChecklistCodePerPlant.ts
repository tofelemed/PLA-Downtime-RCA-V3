import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P7 7.6 (D12, D-P7-5): verification checklist codes are unique per plant, case-insensitive, instead of across the
 * whole table (the v1 unique key `UQ_547ed4b92d53d98e137c8e20c91`). The plain (tenant, code) index goes too: the
 * new unique index serves the same lookups. `down` restores the global key, so it refuses, naming the codes, while
 * two plants share a code.
 */
export class VerificationChecklistCodePerPlant1795400200000
  implements MigrationInterface
{
  name = 'VerificationChecklistCodePerPlant1795400200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "verification_status_codes" DROP CONSTRAINT "UQ_547ed4b92d53d98e137c8e20c91"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_verification_status_codes_tenant_code"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_verification_status_codes_tenant_code" ON "verification_status_codes" ("tenant_id", lower("code"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE codes text;
      BEGIN
        SELECT string_agg(code, ', ' ORDER BY code) INTO codes FROM (
          SELECT lower("code") AS code FROM "verification_status_codes"
           GROUP BY 1 HAVING count(DISTINCT "tenant_id") > 1
        ) shared;
        IF codes IS NOT NULL THEN
          RAISE EXCEPTION 'checklist codes shared by plants: %', codes;
        END IF;
      END $$`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_verification_status_codes_tenant_code"`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_verification_status_codes_tenant_code" ON "verification_status_codes" ("tenant_id", "code")`,
    );
    await queryRunner.query(
      `ALTER TABLE "verification_status_codes" ADD CONSTRAINT "UQ_547ed4b92d53d98e137c8e20c91" UNIQUE ("code")`,
    );
  }
}
