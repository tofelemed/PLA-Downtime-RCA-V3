import { MigrationInterface, QueryRunner } from 'typeorm';

const CONSTRAINT = 'EX_plan_product_slices_sequential_unit_no_overlap';

/** Pairs of approved sequential slices of one scenario and unit that overlap in time (what the constraint refuses). */
const CONFLICTS_SQL =
  `SELECT a.id AS a, b.id AS b FROM "plan_product_slices" a ` +
  `JOIN "plan_product_slices" b ON b.scenario_id = a.scenario_id AND b.unit_id = a.unit_id AND b.id > a.id ` +
  `WHERE a.is_approved AND b.is_approved AND a.stream = 'sequential' AND b.stream = 'sequential' ` +
  `AND tstzrange(a.active_from, a.active_to, '[)') && tstzrange(b.active_from, b.active_to, '[)') ` +
  `ORDER BY a.id, b.id`;

/**
 * P5 5.2 (P02): a single-stream unit makes one product at a time, so approved `sequential` slices of one
 * scenario and unit never overlap in time, whatever the product (the PLAN04 constraint only kept the same
 * product apart). `up` first lists any approved slices that already break the rule and refuses with their
 * ids, so the plans can be corrected before the constraint is added. `down` drops the constraint.
 */
export class PlanSequentialUnitOverlap1795200000000
  implements MigrationInterface
{
  name = 'PlanSequentialUnitOverlap1795200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const conflicts = (await queryRunner.query(CONFLICTS_SQL)) as Array<{
      a: string;
      b: string;
    }>;
    if (conflicts.length > 0) {
      const pairs = conflicts.map((row) => `${row.a}/${row.b}`).join(', ');
      throw new Error(
        `${CONSTRAINT}: approved sequential plan slices overlap on one unit; correct these slice pairs first: ${pairs}`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "plan_product_slices" ADD CONSTRAINT "${CONSTRAINT}" EXCLUDE USING gist ` +
        `("scenario_id" WITH =, "unit_id" WITH =, tstzrange("active_from", "active_to", '[)') WITH &&) ` +
        `WHERE ("is_approved" AND "stream" = 'sequential')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plan_product_slices" DROP CONSTRAINT "${CONSTRAINT}"`,
    );
  }
}
