import { policyStandings, PolicyVersionRow } from './policy-standing';

const at = (iso: string) => new Date(iso);
const row = (
  patch: Partial<PolicyVersionRow> & { id: string; version: number },
): PolicyVersionRow => ({
  unitId: null,
  approved: true,
  effectiveFrom: at('1970-01-01T00:00:00Z'),
  effectiveTo: null,
  ...patch,
});

/** HDPE-TRAIN as stored: version 1 from the start and version 2 from 17 Oct 06:00 (plant time), both approved and open. */
const V1 = row({ id: 'v1', version: 1 });
const V2 = row({
  id: 'v2',
  version: 2,
  effectiveFrom: at('2026-10-17T02:30:00Z'),
});

describe('valuation policy standing (UI review 55.1, owner D28)', () => {
  const now = at('2026-11-15T08:00:00Z');

  it('two approved open versions: only the newer one is in force, and the older one ends where the newer one starts', () => {
    const standings = policyStandings([V1, V2], now);
    expect(standings.get('v2')).toEqual({ inForce: true, validUntil: null });
    expect(standings.get('v1')).toEqual({
      inForce: false,
      validUntil: V2.effectiveFrom,
    });
  });

  it('a newer version that is not approved never ends the approved one and is not in force', () => {
    const draft = row({
      id: 'v3',
      version: 3,
      approved: false,
      effectiveFrom: at('2026-11-01T02:30:00Z'),
    });
    const standings = policyStandings([V1, V2, draft], now);
    expect(standings.get('v2')).toEqual({ inForce: true, validUntil: null });
    expect(standings.get('v3')).toEqual({ inForce: false, validUntil: null });
  });

  it('an approved version that starts later is not in force yet; the one before it ends at its start', () => {
    const future = row({
      id: 'v3',
      version: 3,
      effectiveFrom: at('2026-12-01T02:30:00Z'),
    });
    const standings = policyStandings([V1, V2, future], now);
    expect(standings.get('v2')).toEqual({
      inForce: true,
      validUntil: future.effectiveFrom,
    });
    expect(standings.get('v3')).toEqual({ inForce: false, validUntil: null });
  });

  it('a backdated newer version takes over from its own start: the older ones end there, never before their start', () => {
    const backdated = row({
      id: 'v3',
      version: 3,
      effectiveFrom: at('2026-09-01T00:00:00Z'),
    });
    const standings = policyStandings([V1, V2, backdated], now);
    expect(standings.get('v3')?.inForce).toBe(true);
    expect(standings.get('v1')?.validUntil).toEqual(backdated.effectiveFrom);
    // version 2 starts after version 3 took over, so it never applies: its window is empty, not reversed
    expect(standings.get('v2')).toEqual({
      inForce: false,
      validUntil: V2.effectiveFrom,
    });
  });

  it('a stored end applies as the resolver reads it: an ended version is not in force, and the one in force again runs on', () => {
    const ended = row({
      id: 'v2',
      version: 2,
      effectiveFrom: at('2026-10-17T02:30:00Z'),
      effectiveTo: at('2026-11-01T00:00:00Z'),
    });
    const standings = policyStandings([V1, ended], now);
    expect(standings.get('v2')).toEqual({
      inForce: false,
      validUntil: ended.effectiveTo,
    });
    // the version in force ends only at a later approved start, never at one already behind now
    expect(standings.get('v1')).toEqual({ inForce: true, validUntil: null });
  });

  it('a draft keeps its stored validity; none in force when nothing is approved', () => {
    const draft = row({
      id: 'v1',
      version: 1,
      approved: false,
      effectiveTo: at('2027-01-01T00:00:00Z'),
    });
    expect(policyStandings([draft], now).get('v1')).toEqual({
      inForce: false,
      validUntil: draft.effectiveTo,
    });
  });

  it('a unit version stands in its own scope, apart from the tenant-wide versions', () => {
    const unitVersion = row({
      id: 'u1',
      version: 3,
      unitId: 'unit-1',
      effectiveFrom: at('2026-10-20T00:00:00Z'),
    });
    const standings = policyStandings([V1, V2, unitVersion], now);
    expect(standings.get('v2')).toEqual({ inForce: true, validUntil: null });
    expect(standings.get('u1')).toEqual({ inForce: true, validUntil: null });
  });
});
