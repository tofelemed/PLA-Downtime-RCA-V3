import { inForceSinceFirstShift } from './verify-checks-flow';
import { TIMES } from './train-catalog';

const version = (
  effectiveFrom: string,
  effectiveTo: string | null,
  state = 'approved',
) => ({ state, effectiveFrom, effectiveTo });

describe('Marun stop policy in force since the first shift (P5 5.1 follow-up)', () => {
  it('holds when the version in force is the commissioning one', () => {
    expect(
      inForceSinceFirstShift(
        [version('2026-10-17T02:00:01.000Z', null)],
        TIMES.dayStart,
      ),
    ).toBe(true);
  });

  it('holds when a later approved version (the P5 HDPE loss policy) continues an unbroken chain from before the first shift', () => {
    const versions = [
      version('2026-12-08T05:12:27.864Z', null),
      version('2026-10-17T02:00:01.000Z', '2026-12-08T05:12:27.864Z'),
      version('2026-10-17T02:00:00.000Z', '2026-10-17T02:00:01.000Z'),
    ];
    expect(inForceSinceFirstShift(versions, TIMES.dayStart)).toBe(true);
  });

  it('fails when nothing approved covers the first shift, or the chain has a gap', () => {
    expect(
      inForceSinceFirstShift(
        [version('2026-12-08T05:12:27.864Z', null)],
        TIMES.dayStart,
      ),
    ).toBe(false);
    const gap = [
      version('2026-12-08T05:12:27.864Z', null),
      version('2026-10-17T02:00:01.000Z', '2026-11-01T00:00:00.000Z'),
    ];
    expect(inForceSinceFirstShift(gap, TIMES.dayStart)).toBe(false);
  });

  it('ignores drafts and retired versions', () => {
    const versions = [
      version('2026-12-08T05:12:27.864Z', null),
      version(
        '2026-10-17T02:00:01.000Z',
        '2026-12-08T05:12:27.864Z',
        'retired',
      ),
    ];
    expect(inForceSinceFirstShift(versions, TIMES.dayStart)).toBe(false);
  });
});
