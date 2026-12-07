import { DatedVersion, winsOnOrAfter } from './override-in-force';

const v = (
  version: number,
  effectiveFrom: string,
  effectiveTo: string | null = null,
): DatedVersion => ({ version, effectiveFrom, effectiveTo });

/** Extruder1 overrides (HDPE): which one wins resolution on some date on or after a site version's start. */
describe('winsOnOrAfter (the override in force, Task 1.5 guard 3)', () => {
  it('an open-ended override that starts later still wins from its own start', () => {
    const only = v(1, '2026-12-01');
    expect(winsOnOrAfter(only, [only], '2026-11-20')).toBe(true);
  });

  it('an old open-ended override superseded by a newer open-ended one wins nowhere after the newer start', () => {
    const old = v(1, '2026-10-01');
    const newer = v(2, '2026-11-01');
    expect(winsOnOrAfter(old, [old, newer], '2026-11-20')).toBe(false);
    expect(winsOnOrAfter(old, [old, newer], '2026-10-15')).toBe(true);
    expect(winsOnOrAfter(newer, [old, newer], '2026-11-20')).toBe(true);
  });

  it('a bounded newer version hands the unit back to the site calendar after it ends; the older one does not return (7.2a, D-P7-2)', () => {
    const old = v(1, '2026-10-01');
    const window = v(2, '2026-11-01', '2026-12-01');
    expect(winsOnOrAfter(old, [old, window], '2026-11-05')).toBe(false);
    expect(winsOnOrAfter(old, [old, window], '2026-10-15')).toBe(true);
    expect(winsOnOrAfter(window, [old, window], '2026-11-20')).toBe(true);
    expect(winsOnOrAfter(window, [old, window], '2026-12-01')).toBe(false);
  });

  it('a version that ended before the date wins nowhere on or after it', () => {
    const ended = v(1, '2026-10-23', '2026-10-27');
    expect(winsOnOrAfter(ended, [ended], '2026-10-27')).toBe(false);
    expect(winsOnOrAfter(ended, [ended], '2026-10-26')).toBe(true);
  });

  it('a higher version starting on the same day leaves the candidate no date, even after the higher one ends (7.2a)', () => {
    const base = v(1, '2026-10-01');
    const early = v(2, '2026-10-01', '2026-11-01');
    const late = v(3, '2026-11-10');
    expect(winsOnOrAfter(base, [base, early, late], '2026-10-01')).toBe(false);
    expect(winsOnOrAfter(early, [base, early, late], '2026-10-01')).toBe(true);
    expect(winsOnOrAfter(late, [base, early, late], '2026-10-01')).toBe(true);
  });
});

/** Site calendars keep "the highest version covering the date" (OD10: the 7.2a rule is for unit versions only). */
describe('winsOnOrAfter, site rule (OD10)', () => {
  it('a bounded newer site version leaves the older one in force after it ends', () => {
    const old = v(1, '2026-10-01');
    const window = v(2, '2026-11-01', '2026-12-01');
    expect(winsOnOrAfter(old, [old, window], '2026-11-05', 'site')).toBe(true);
    expect(winsOnOrAfter(window, [old, window], '2026-12-01', 'site')).toBe(
      false,
    );
  });

  it('a higher site version covering the candidate on both sides leaves the middle when it has a hole', () => {
    const base = v(1, '2026-10-01');
    const early = v(2, '2026-10-01', '2026-11-01');
    const late = v(3, '2026-11-10');
    expect(winsOnOrAfter(base, [base, early, late], '2026-10-01', 'site')).toBe(
      true,
    );
    expect(winsOnOrAfter(base, [base, early, late], '2026-11-10', 'site')).toBe(
      false,
    );
  });
});
