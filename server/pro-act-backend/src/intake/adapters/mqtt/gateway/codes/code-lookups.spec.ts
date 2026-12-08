import {
  assetByCode,
  productByCode,
  targetCodeExists,
  unitByCode,
} from './code-lookups';

/** The plant's unit, asset and product codes as the gateway names them: case-insensitive, the exact spelling first. */
describe('gateway code look-ups', () => {
  let query: jest.Mock;
  const db = () => ({ query }) as never;

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([]);
  });

  it('matches the unit code ignoring case, the exact spelling first', async () => {
    query.mockResolvedValue([
      { id: 'unit-lower', code: 'extruder1' },
      { id: 'unit-1', code: 'Extruder1' },
    ]);
    await expect(unitByCode(db(), 't1', 'Extruder1')).resolves.toEqual({
      id: 'unit-1',
      code: 'Extruder1',
    });
    query.mockResolvedValue([{ id: 'unit-2', code: 'POLY1' }]);
    await expect(unitByCode(db(), 't1', 'poly1')).resolves.toEqual({
      id: 'unit-2',
      code: 'POLY1',
    });
  });

  it('two case variants and neither spelled as delivered match nothing', async () => {
    query.mockResolvedValue([
      { id: 'a', code: 'extruder1' },
      { id: 'b', code: 'EXTRUDER1' },
    ]);
    await expect(unitByCode(db(), 't1', 'Extruder1')).resolves.toBeNull();
    query.mockResolvedValue([]);
    await expect(unitByCode(db(), 't1', 'EXT9')).resolves.toBeNull();
  });

  it('asks for the exact spelling first, so it is among the two rows however many case variants exist', async () => {
    await unitByCode(db(), 't1', 'Extruder1');
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /lower\("code"\) = lower\(\$2\) ORDER BY \("code" = \$2\) DESC LIMIT 2$/,
      ),
      ['t1', 'Extruder1'],
    );
    query.mockClear();
    await assetByCode(db(), { tenantId: 't1', unitId: 'unit-1' }, 'EXT1-GP');
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /lower\("code"\) = lower\(\$3\) ORDER BY \("code" = \$3\) DESC LIMIT 2$/,
      ),
      ['t1', 'unit-1', 'EXT1-GP'],
    );
    query.mockClear();
    await productByCode(db(), 't1', 'HD5502');
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /FROM "products" .*lower\("code"\) = lower\(\$2\) ORDER BY \("code" = \$2\) DESC LIMIT 2$/,
      ),
      ['t1', 'HD5502'],
    );
  });

  it('an enabled organisation grade resolves: the plant products plus the organisation products it enabled (5.3a)', async () => {
    query.mockResolvedValue([{ id: 'org-train-b', code: 'TRAIN-B' }]);
    await expect(productByCode(db(), 't1', 'TRAIN-B')).resolves.toEqual({
      id: 'org-train-b',
      code: 'TRAIN-B',
    });
    const [sql] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(
      '("tenant_id" = $1 OR ("tenant_id" IS NULL AND "id" IN (SELECT "product_id" FROM "plant_products" WHERE "tenant_id" = $1)))',
    );
  });

  it('an alias may target an enabled organisation grade: the product target is checked like productByCode (5.3a c5)', async () => {
    query.mockResolvedValue([{ found: 1 }]);
    await expect(
      targetCodeExists(db(), 't1', { field: 'product', code: 'TRAIN-B' }),
    ).resolves.toBe(true);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(
      '("tenant_id" = $1 OR ("tenant_id" IS NULL AND "id" IN (SELECT "product_id" FROM "plant_products" WHERE "tenant_id" = $1)))',
    );
    expect(params).toEqual(['t1', 'TRAIN-B']);
  });

  it('guard: other alias targets stay the plant rows of their own table', async () => {
    query.mockResolvedValue([]);
    await expect(
      targetCodeExists(db(), 't1', { field: 'unit', code: 'POLY1' }),
    ).resolves.toBe(false);
    const [sql] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('FROM "units" WHERE "tenant_id" = $1 AND');
    expect(sql).not.toContain('plant_products');
  });
});
