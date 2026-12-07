import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { assertPointUnit, clearPointIssues } from './gateway-point-binding';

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
  it('accepts a signal of the unit the gateway lists the point under (after the unit alias)', async () => {
    const { manager, query } = managerReturning([
      { unitCode: 'EXT1', unitId: 'unit-extruder1' },
    ]);
    await expect(assertPointUnit(manager, BINDING)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('"mqtt_code_aliases"'),
      ['t1', 'c1', 'EXT1.MELT_TEMP'],
    );
  });

  it('refuses a signal of another unit with 422 POINT_UNIT_MISMATCH', async () => {
    const { manager } = managerReturning([
      { unitCode: 'EXT1', unitId: 'unit-extruder1' },
    ]);
    const other = { ...BINDING, unitId: 'unit-pelletizer' };
    await expect(assertPointUnit(manager, other)).rejects.toThrow(
      UnprocessableEntityException,
    );
    await expect(assertPointUnit(manager, other)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'POINT_UNIT_MISMATCH',
      }) as unknown,
    });
  });

  it('does not check a point the gateway never listed (a PI source key)', async () => {
    const { manager } = managerReturning([]);
    await expect(assertPointUnit(manager, BINDING)).resolves.toBeUndefined();
  });

  it('clears every listed issue of the point once it is bound', async () => {
    const { manager, query } = managerReturning([]);
    await clearPointIssues(manager, BINDING);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('DELETE FROM "gateway_point_issues"'),
      ['t1', 'c1', 'EXT1.MELT_TEMP'],
    );
  });
});
