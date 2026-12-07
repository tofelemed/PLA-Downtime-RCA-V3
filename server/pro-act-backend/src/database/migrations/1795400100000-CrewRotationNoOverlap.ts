import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P7 7.2b (T10, D-P7-2): two rotations of one crew may not cover the same operational date. The dates are
 * half-open (`effective_to` exclusive, NULL = no end), so a rotation ending on 5 Nov and the next starting on
 * 5 Nov do not overlap. Stored overlaps stop the migration with the crews named, before the constraint is added
 * (`btree_gist` exists since the shift-instance exclusion). `down` drops the constraint.
 */
export class CrewRotationNoOverlap1795400100000 implements MigrationInterface {
  name = 'CrewRotationNoOverlap1795400100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE crews text;
      BEGIN
        SELECT string_agg(DISTINCT a."crew_id"::text, ', ') INTO crews
          FROM "crew_rotations" a
          JOIN "crew_rotations" b ON b."crew_id" = a."crew_id" AND b."id" <> a."id"
         WHERE daterange(a."effective_from", a."effective_to", '[)')
            && daterange(b."effective_from", b."effective_to", '[)');
        IF crews IS NOT NULL THEN
          RAISE EXCEPTION 'crew rotations overlap for crews: %', crews;
        END IF;
      END $$`);
    await queryRunner.query(
      `ALTER TABLE "crew_rotations" ADD CONSTRAINT "EX_crew_rotations_crew_no_overlap" ` +
        `EXCLUDE USING gist ("crew_id" WITH =, daterange("effective_from", "effective_to", '[)') WITH &&)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "crew_rotations" DROP CONSTRAINT "EX_crew_rotations_crew_no_overlap"`,
    );
  }
}
