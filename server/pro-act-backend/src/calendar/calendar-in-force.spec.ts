import {
  coversDay,
  InForceCandidate,
  inForceIds,
  ownCalendarUnitIds,
  supersededIds,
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

  it('marks a published version superseded when a higher published version of its calendar governs all its days (P4 follow-up 4)', () => {
    const ids = supersededIds([
      // Extruder1: v2 from 28 Oct at 00:00, then v3 from 17 Oct at 06:00 — v3 is picked on every day v2 has started
      version({
        id: 'u-v2',
        unitId: 'u1',
        version: 2,
        effectiveFrom: '2026-10-28',
      }),
      version({
        id: 'u-v3',
        unitId: 'u1',
        version: 3,
        effectiveFrom: '2026-10-17',
      }),
      // a later start leaves the earlier days to the lower version: not superseded
      version({
        id: 'u2-v1',
        unitId: 'u2',
        version: 1,
        effectiveFrom: '2026-10-17',
      }),
      version({
        id: 'u2-v2',
        unitId: 'u2',
        version: 2,
        effectiveFrom: '2026-11-01',
      }),
      // site: v2 covers v1's days; a bounded higher version covers only a bounded lower one
      version({ id: 's-v1', version: 1 }),
      version({ id: 's-v2', version: 2 }),
      version({ id: 's2-v1', siteId: 's2', version: 1 }),
      version({
        id: 's2-v2',
        siteId: 's2',
        version: 2,
        effectiveTo: '2026-12-01',
      }),
      version({ id: 'draft', unitId: 'u1', version: 4, state: 'draft' }),
    ]);
    expect([...ids].sort()).toEqual(['s-v1', 'u-v2']);
  });

  it('a draft never supersedes, and an ended unit version still hides a lower one it started before', () => {
    const ids = supersededIds([
      version({
        id: 'a',
        unitId: 'u1',
        version: 1,
        effectiveFrom: '2026-11-01',
      }),
      version({
        id: 'b',
        unitId: 'u1',
        version: 2,
        effectiveFrom: '2026-10-20',
        effectiveTo: '2026-11-10',
      }),
      version({ id: 'c', unitId: 'u2', version: 1 }),
      version({ id: 'd', unitId: 'u2', version: 2, state: 'draft' }),
    ]);
    expect([...ids]).toEqual(['a']);
  });
});
