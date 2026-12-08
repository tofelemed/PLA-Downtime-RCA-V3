import { QueryRunner } from 'typeorm';
import { PlanSequentialUnitOverlap1795200000000 } from './migrations/1795200000000-PlanSequentialUnitOverlap';

function runner(conflicts: Array<{ a: string; b: string }>): {
  sql: string[];
  queryRunner: QueryRunner;
} {
  const sql: string[] = [];
  const queryRunner = {
    query: (q: string) => {
      sql.push(q);
      return Promise.resolve(q.startsWith('SELECT') ? conflicts : undefined);
    },
  } as unknown as QueryRunner;
  return { sql, queryRunner };
}

describe('PlanSequentialUnitOverlap1795200000000 (5.2, P02)', () => {
  it('adds the sequential per-unit exclusion when no approved slices conflict', async () => {
    const { sql, queryRunner } = runner([]);
    await new PlanSequentialUnitOverlap1795200000000().up(queryRunner);
    expect(sql).toHaveLength(2);
    expect(sql[1]).toContain(
      'ADD CONSTRAINT "EX_plan_product_slices_sequential_unit_no_overlap" EXCLUDE USING gist ("scenario_id" WITH =, "unit_id" WITH =, tstzrange("active_from", "active_to", \'[)\') WITH &&) WHERE ("is_approved" AND "stream" = \'sequential\')',
    );
  });

  it('refuses with the conflicting slice ids when existing approved slices overlap', async () => {
    const { sql, queryRunner } = runner([{ a: 'slice-1', b: 'slice-2' }]);
    await expect(
      new PlanSequentialUnitOverlap1795200000000().up(queryRunner),
    ).rejects.toThrow('slice-1/slice-2');
    expect(sql).toHaveLength(1);
  });

  it('down drops the constraint', async () => {
    const { sql, queryRunner } = runner([]);
    await new PlanSequentialUnitOverlap1795200000000().down(queryRunner);
    expect(sql).toEqual([
      'ALTER TABLE "plan_product_slices" DROP CONSTRAINT "EX_plan_product_slices_sequential_unit_no_overlap"',
    ]);
  });
});
