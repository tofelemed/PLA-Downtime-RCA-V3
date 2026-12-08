import { ResolvableVersion, versionOn } from './calendar-resolution';

const site = (
  id: string,
  version: number,
  effectiveFrom: string,
  effectiveTo: string | null,
): ResolvableVersion => ({
  id,
  unitId: null,
  version,
  effectiveFrom,
  effectiveTo,
});
const unit = (
  id: string,
  version: number,
  effectiveFrom: string,
  effectiveTo: string | null,
): ResolvableVersion => ({
  id,
  unitId: 'u1',
  version,
  effectiveFrom,
  effectiveTo,
});

describe('versionOn (7.2a, T09, D-P7-2)', () => {
  it('a newer unit version that ends hands the unit back to the site calendar (T09)', () => {
    const versions = [
      site('s1', 1, '2026-10-01', null),
      unit('u1-v1', 1, '2026-11-01', null),
      unit('u1-v2', 2, '2026-11-01', '2026-11-10'),
    ];
    expect(versionOn(versions, 'u1', '2026-11-09')?.id).toBe('u1-v2');
    expect(versionOn(versions, 'u1', '2026-11-10')?.id).toBe('s1');
    expect(versionOn(versions, 'u1', '2026-10-31')?.id).toBe('s1');
  });

  it('guard, passes before the change: a newer unit version not yet in force leaves the older one in force until its start', () => {
    const versions = [
      site('s1', 1, '2026-10-01', null),
      unit('u1-v1', 1, '2026-11-01', null),
      unit('u1-v2', 2, '2026-11-20', null),
    ];
    expect(
      ['2026-11-19', '2026-11-20'].map(
        (date) => versionOn(versions, 'u1', date)?.id,
      ),
    ).toEqual(['u1-v1', 'u1-v2']);
  });

  it('guard, passes before the change (OD10): an ended newest site version leaves the older open site version in force', () => {
    const versions = [
      site('s1-v1', 1, '2026-10-01', null),
      site('s1-v2', 2, '2026-11-01', '2026-11-10'),
    ];
    expect(versionOn(versions, 'u9', '2026-11-10')?.id).toBe('s1-v1');
  });
});
