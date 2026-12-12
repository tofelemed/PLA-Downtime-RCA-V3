import {
  codeScopeOf,
  GatewayCodeResolver,
  GatewayCodeScope,
} from './gateway-code-resolver.service';

const AT = new Date('2026-11-03T12:05:03Z');

/** The plant's own codes as OT sends them (no aliases); reasons through the code library in force at the event start. */
describe('GatewayCodeResolver', () => {
  let query: jest.Mock;
  let resolveFacts: jest.Mock;
  let resolver: GatewayCodeResolver;
  const scope: GatewayCodeScope = { tenantId: 't1', connectionId: 'c1' };

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([]);
    resolveFacts = jest.fn().mockResolvedValue({ ids: {}, diagnostics: [] });
    resolver = new GatewayCodeResolver(
      { query } as never,
      { resolveFacts } as never,
    );
  });

  it("the scope of a message is its envelope's tenant and connection", () => {
    expect(
      codeScopeOf({ tenantId: 't1', connectionId: 'c1', extra: 1 } as never),
    ).toEqual(scope);
  });

  it('a unit is looked up by the delivered code (case-insensitive in SQL)', async () => {
    query.mockResolvedValue([{ id: 'u-ext1', code: 'Extruder1' }]);
    await expect(resolver.unit(scope, 'extruder1')).resolves.toEqual({
      status: 'resolved',
      id: 'u-ext1',
      code: 'Extruder1',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ['t1', 'extruder1']);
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

  it('equipment is looked up under the unit', async () => {
    query.mockResolvedValue([{ id: 'a-gp', code: 'EXT1-GP' }]);
    await expect(
      resolver.equipment(scope, 'u-ext1', 'EXT1-GP'),
    ).resolves.toEqual({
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

  it('a reason resolves through the code library at the event start', async () => {
    resolveFacts.mockResolvedValue({
      ids: { reasonCodeId: 'r-mech' },
      diagnostics: [],
    });
    await expect(resolver.reason(scope, 'MECH-VIBRATION', AT)).resolves.toEqual(
      {
        status: 'resolved',
        id: 'r-mech',
        code: 'MECH-VIBRATION',
      },
    );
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

  it('a product is looked up by the delivered code', async () => {
    query.mockResolvedValue([{ id: 'p-1', code: 'HD5502' }]);
    await expect(resolver.product(scope, 'HD5502')).resolves.toEqual({
      status: 'resolved',
      id: 'p-1',
      code: 'HD5502',
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ['t1', 'HD5502']);
  });
});
