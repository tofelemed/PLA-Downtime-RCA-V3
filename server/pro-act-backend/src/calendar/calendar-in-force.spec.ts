import {
  coversDay,
  InForceCandidate,
  inForceIds,
  ownCalendarUnitIds,
} from './calendar-in-force';

const version = (patch: Partial<InForceCandidate>): InForceCandidate => ({
  id: 'v',
  siteId: 's1',
  unitId: null,
  state: 'published',
  version: 1,
  effectiveFrom: '2026-10-17',
  effectiveTo: null,
  ...patch,
});

describe('calendar in force (page 52 Asks 52.1, 52.2)', () => {
  const today = () => '2026-11-14';

  it('a published version covers the days of its half-open window only', () => {
    expect(coversDay(version({}), '2026-10-17')).toBe(true);
    expect(
      coversDay(version({ effectiveTo: '2026-11-14' }), '2026-11-14'),
    ).toBe(false);
    expect(
      coversDay(version({ effectiveFrom: '2026-11-15' }), '2026-11-14'),
    ).toBe(false);
    expect(coversDay(version({ state: 'draft' }), '2026-11-14')).toBe(false);
  });

  it('marks one version per calendar: the highest published version covering today', () => {
    const ids = inForceIds(
      [
        version({ id: 'site-1', version: 1 }),
        version({ id: 'site-2', version: 2, effectiveFrom: '2026-11-01' }),
        version({ id: 'site-3', version: 3, state: 'draft' }),
        version({ id: 'unit-1', unitId: 'u1', version: 1 }),
        version({
          id: 'unit-2',
          unitId: 'u1',
          version: 2,
          effectiveFrom: '2026-12-01',
        }),
      ],
      today,
    );
    expect([...ids].sort()).toEqual(['site-2', 'unit-1']);
  });

  it('a newer unit version that has ended leaves the unit on the site calendar: no unit version is in force (7.2a, D-P7-2)', () => {
    const versions = [
      version({ id: 'site-1', version: 1 }),
      version({ id: 'unit-1', unitId: 'u1', version: 1 }),
      version({
        id: 'unit-2',
        unitId: 'u1',
        version: 2,
        effectiveFrom: '2026-11-01',
        effectiveTo: '2026-11-10',
      }),
    ];
    expect([...inForceIds(versions, today)]).toEqual(['site-1']);
    expect(ownCalendarUnitIds(versions, today())).toEqual([]);
    expect(ownCalendarUnitIds(versions, '2026-11-09')).toEqual(['u1']);
  });

  it('reads today per site (each site has its own zone and day start)', () => {
    const ids = inForceIds(
      [
        version({ id: 'a', siteId: 's1', effectiveFrom: '2026-11-14' }),
        version({ id: 'b', siteId: 's2', effectiveFrom: '2026-11-14' }),
      ],
      (siteId) => (siteId === 's1' ? '2026-11-14' : '2026-11-13'),
    );
    expect([...ids]).toEqual(['a']);
  });

  it('names the units whose own published calendar covers today, each once', () => {
    const units = ownCalendarUnitIds(
      [
        version({ unitId: 'u2' }),
        version({ unitId: 'u1' }),
        version({ unitId: 'u1', version: 2 }),
        version({ unitId: 'u3', effectiveTo: '2026-11-01' }),
        version({ unitId: 'u4', state: 'draft' }),
        version({ unitId: null }),
      ],
      '2026-11-14',
    );
    expect(units).toEqual(['u1', 'u2']);
  });
});
