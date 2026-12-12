import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { assertPointUnit, resolvePointIssues } from './gateway-point-binding';

const BINDING = {
  tenantId: 't1',
  connectionId: 'c1',
  sourceKey: 'EXT1.MELT_TEMP',
  unitId: 'unit-extruder1',
};

function managerReturning(rows: unknown[]): {
  manager: EntityManager;
  query: jest.Mock;
} {
  const query = jest.fn().mockResolvedValue(rows);
  return { manager: { query } as unknown as EntityManager, query };
}

/** Binding a gateway point to a signal (P3 3.10, carried from 3.3c): the unit must match; issues clear. */
describe('gateway point binding', () => {
  it('accepts a signal of the unit the gateway lists the point under (by unit code, no aliases)', async () => {
    const { manager, query } = managerReturning([
      { unitCode: 'EXT1', unitId: 'unit-extruder1' },
    ]);
    await expect(assertPointUnit(manager, BINDING)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledWith(
      expect.not.stringContaining('"mqtt_code_aliases"'),
      ['t1', 'c1', 'EXT1.MELT_TEMP'],
    );
  });

  it('refuses a signal of another unit with 422 POINT_UNIT_MISMATCH, naming the plant unit', async () => {
    const { manager } = managerReturning([
      { unitCode: 'EXT1', unitId: 'unit-extruder1', plantUnit: 'Extruder1' },
    ]);
    const other = { ...BINDING, unitId: 'unit-pelletizer' };
    await expect(assertPointUnit(manager, other)).rejects.toThrow(
      UnprocessableEntityException,
    );
    await expect(assertPointUnit(manager, other)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'POINT_UNIT_MISMATCH',
        message: expect.stringContaining('plant unit Extruder1') as unknown,
        details: { plantUnit: 'Extruder1', gatewayUnitCode: 'EXT1' },
      }) as unknown,
    });
  });

  it('does not check a point the gateway never listed (a PI source key)', async () => {
    const { manager } = managerReturning([]);
    await expect(assertPointUnit(manager, BINDING)).resolves.toBeUndefined();
  });

  it('marks the open issues of the point resolved once it is bound (kept, not deleted)', async () => {
    const { manager, query } = managerReturning([]);
    await resolvePointIssues(manager, BINDING);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(
      'UPDATE "gateway_point_issues" SET "resolved_at" = now()',
    );
    expect(sql).not.toContain('DELETE');
    expect(params).toEqual(['t1', 'c1', 'EXT1.MELT_TEMP']);
  });

  it('checks the last known unit of an already-bound point too (resolved rows are read)', async () => {
    const { manager, query } = managerReturning([
      { unitCode: 'EXT1', unitId: 'unit-extruder1' },
    ]);
    const other = { ...BINDING, unitId: 'unit-pelletizer' };
    await expect(assertPointUnit(manager, other)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'POINT_UNIT_MISMATCH',
      }) as unknown,
    });
    const [sql] = query.mock.calls[0] as [string];
    expect(sql).not.toContain('resolved_at');
  });
});
