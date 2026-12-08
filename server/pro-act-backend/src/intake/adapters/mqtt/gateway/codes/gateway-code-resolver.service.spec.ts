import { aliasMapOf } from './alias-map';
import {
  GatewayCodeResolver,
  GatewayCodeScope,
} from './gateway-code-resolver.service';

const AT = new Date('2026-11-03T12:05:03Z');

/** Alias first, then the plant's own codes (06 §4.2); reasons through the code library in force at the event start. */
describe('GatewayCodeResolver', () => {
  let query: jest.Mock;
  let aliasesOf: jest.Mock;
  let resolveFacts: jest.Mock;
  let resolver: GatewayCodeResolver;
  const scope: GatewayCodeScope = {
    tenantId: 't1',
    connectionId: 'c1',
    aliases: aliasMapOf([
      { field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' },
      { field: 'equipment', sourceCode: 'GP', targetCode: 'EXT1-GP' },
      { field: 'reason', sourceCode: 'VIB', targetCode: 'MECH-VIBRATION' },
      { field: 'shift', sourceCode: 'D', targetCode: 'Day' },
      { field: 'product', sourceCode: '5502', targetCode: 'HD5502' },
    ]),
  };

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([]);
    aliasesOf = jest.fn().mockResolvedValue(aliasMapOf([]));
    resolveFacts = jest.fn().mockResolvedValue({ ids: {}, diagnostics: [] });
    resolver = new GatewayCodeResolver(
      { query } as never,
      { aliasesOf } as never,
      { resolveFacts } as never,
    );
  });

  it('loads the connection aliases once per message, with no cache', async () => {
    const loaded = await resolver.scopeOf({
      tenantId: 't1',
      connectionId: 'c1',
    });
    expect(aliasesOf).toHaveBeenCalledWith({
      tenantId: 't1',
      connectionId: 'c1',
    });
    expect(loaded).toMatchObject({ tenantId: 't1', connectionId: 'c1' });
  });

  it('a unit alias binds a code the plant does not use (EXT1 → Extruder1)', async () => {
    query.mockResolvedValue([{ id: 'u-ext1', code: 'Extruder1' }]);
    await expect(resolver.unit(scope, 'ext1')).resolves.toEqual({
      status: 'resolved',
      id: 'u-ext1',
      code: 'Extruder1',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ['t1', 'Extruder1']);
  });

  it('an unknown code keeps the delivered spelling', async () => {
    await expect(resolver.unit(scope, 'EXT1')).resolves.toEqual({
      status: 'unknown',
      delivered: 'EXT1',
    });
    await expect(
      resolver.equipment(scope, 'u-ext1', 'EXT1-XX'),
    ).resolves.toEqual({ status: 'unknown', delivered: 'EXT1-XX' });
    await expect(resolver.product(scope, 'HD9999')).resolves.toEqual({
      status: 'unknown',
      delivered: 'HD9999',
    });
  });

  it('equipment is looked up under the unit, after its alias', async () => {
    query.mockResolvedValue([{ id: 'a-gp', code: 'EXT1-GP' }]);
    await expect(resolver.equipment(scope, 'u-ext1', 'GP')).resolves.toEqual({
      status: 'resolved',
      id: 'a-gp',
      code: 'EXT1-GP',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      't1',
      'u-ext1',
      'EXT1-GP',
    ]);
  });

  it('a reason resolves through the code library at the event start, after its alias', async () => {
    resolveFacts.mockResolvedValue({
      ids: { reasonCodeId: 'r-mech' },
      diagnostics: [],
    });
    await expect(resolver.reason(scope, 'vib', AT)).resolves.toEqual({
      status: 'resolved',
      id: 'r-mech',
      code: 'MECH-VIBRATION',
    });
    expect(resolveFacts).toHaveBeenCalledWith(
      't1',
      { reason: 'MECH-VIBRATION' },
      AT,
    );
  });

  it('an unknown or ambiguous reason is unknown (never a guessed code)', async () => {
    resolveFacts.mockResolvedValue({
      ids: {},
      diagnostics: [{ code: 'CODE_AMBIGUOUS', field: 'reason', message: 'x' }],
    });
    await expect(resolver.reason(scope, 'PROC-KILL', AT)).resolves.toEqual({
      status: 'unknown',
      delivered: 'PROC-KILL',
    });
  });

  it('a reason the library has but cannot use at the event start is unknown and says why (7.6, D-P7-5)', async () => {
    resolveFacts.mockResolvedValue({
      ids: {},
      diagnostics: [{ code: 'CODE_UNRESOLVED', field: 'reason', message: 'x' }],
      reasonNotUsable: 'retired',
    });
    await expect(resolver.reason(scope, 'MECH-OLD', AT)).resolves.toEqual({
      status: 'unknown',
      delivered: 'MECH-OLD',
      notUsable: 'retired',
    });
  });

  it('a product alias and the shift name alias give the canonical codes', async () => {
    query.mockResolvedValue([{ id: 'p-1', code: 'HD5502' }]);
    await expect(resolver.product(scope, '5502')).resolves.toEqual({
      status: 'resolved',
      id: 'p-1',
      code: 'HD5502',
    });
    await expect(resolver.shift(scope, 'd')).resolves.toBe('Day');
    await expect(resolver.shift(scope, 'Night')).resolves.toBe('Night');
  });
});
