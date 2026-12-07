import { assetByCode, productByCode, unitByCode } from './code-lookups';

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
});
