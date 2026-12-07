import {
  dayStartConflicts,
  plantClockConflict,
  ScopedDayStart,
} from './day-start-conflicts';

const site = (
  siteId: string,
  version: number,
  dayStart: string,
  from: string,
  to: string | null = null,
): ScopedDayStart => ({
  scopeKey: `site:${siteId}`,
  siteId,
  unitId: null,
  version,
  dayStart,
  effectiveFrom: from,
  effectiveTo: to,
});

const unit = (
  unitId: string,
  version: number,
  dayStart: string,
  from: string,
  to: string | null = null,
): ScopedDayStart => ({
  ...site('main', version, dayStart, from, to),
  scopeKey: `unit:${unitId}`,
  unitId,
});

/** HDPE: the plant's one production day over the span of a version being written (Task 1.5 fix round 1, T05). */
describe('dayStartConflicts', () => {
  const plant = [
    site('main', 1, '06:00', '2026-10-01'),
    site('main', 2, '07:00', '2027-06-01'),
    unit('ext1', 1, '00:00', '2026-10-28'),
    unit('ext1', 2, '06:00', '2026-12-01'),
    site('bagging', 1, '06:00', '2026-11-01'),
  ];

  it('an open-ended override at 06:00 meets the site’s 07:00 from 2027-06-01; bounded before it, it does not', () => {
    const open = {
      scopeKey: 'unit:bag1',
      effectiveFrom: '2027-05-01',
      effectiveTo: null,
      dayStart: '06:00',
    };
    expect(dayStartConflicts(plant, open)).toEqual([plant[1]]);
    expect(
      dayStartConflicts(plant, { ...open, effectiveTo: '2027-06-01' }),
    ).toEqual([]);
  });

  it('an old override superseded by a newer one is no conflict; the newer one is, wherever it wins', () => {
    const siteChange = {
      scopeKey: 'site:main',
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
      dayStart: '07:00',
    };
    expect(dayStartConflicts(plant, siteChange)).toEqual([plant[3], plant[4]]);
  });

  it('versions of the scope being written are superseded, not conflicts', () => {
    const sameUnit = {
      scopeKey: 'unit:ext1',
      effectiveFrom: '2026-12-15',
      effectiveTo: null,
      dayStart: '06:00',
    };
    expect(dayStartConflicts(plant.slice(2, 4), sameUnit)).toEqual([]);
  });

  it('a version that only covers dates before the span is no conflict', () => {
    const ended = [site('main', 1, '06:00', '2026-10-01', '2026-11-01')];
    const later = {
      scopeKey: 'site:bagging',
      effectiveFrom: '2026-11-01',
      effectiveTo: null,
      dayStart: '07:00',
    };
    expect(dayStartConflicts(ended, later)).toEqual([]);
  });
});

describe('plantClockConflict (the plant clock borrows a neighbour’s day start before the first version)', () => {
  const main = [site('main', 1, '06:00', '2026-10-01')];

  it('a 07:00 unit calendar in September meets the plant clock’s 06:00 borrowed from the first version', () => {
    const september = {
      scopeKey: 'unit:ext1',
      effectiveFrom: '2026-09-01',
      effectiveTo: '2026-09-15',
      dayStart: '07:00',
    };
    expect(plantClockConflict(main, september)).toEqual(main[0]);
    expect(
      plantClockConflict(main, { ...september, dayStart: '06:00' }),
    ).toBeNull();
  });

  it('checks every boundary inside the span, and nothing without a plant calendar', () => {
    const changing = [...main, site('main', 2, '07:00', '2027-06-01')];
    const open = {
      scopeKey: 'unit:bag1',
      effectiveFrom: '2027-05-01',
      effectiveTo: null,
      dayStart: '06:00',
    };
    expect(plantClockConflict(changing, open)).toEqual(changing[1]);
    expect(plantClockConflict([], open)).toBeNull();
  });
});
