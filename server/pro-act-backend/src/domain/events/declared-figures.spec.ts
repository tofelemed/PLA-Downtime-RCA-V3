import {
  DECLARED_CONFIRMED_STATUSES,
  declaredIdentityGap,
  DeclaredFigures,
  isDeclaredConfirmed,
  parseDeclaredFigures,
} from './declared-figures';

const FIGURES: DeclaredFigures = {
  planned: 120,
  actual: 112.5,
  shortfall: 7.5,
  uom: 't',
  measurementQuality: null,
  weigherFault: null,
  qualityNote: null,
  sourceStatus: null,
  plan: null,
  piSource: null,
};

describe('parseDeclaredFigures', () => {
  it('reads a complete value, with defaults for the optional parts', () => {
    expect(
      parseDeclaredFigures({
        planned: 120,
        actual: '112.5',
        shortfall: 7.5,
        uom: 't',
        sourceStatus: 'CONFIRMED',
        plan: { source: 'OT', planId: 'p-1', revision: 3, approved: true },
        piSource: { actualTag: 'tag', eventFrameId: 'ef-1' },
      }),
    ).toEqual({
      ...FIGURES,
      sourceStatus: 'CONFIRMED',
      plan: { source: 'OT', planId: 'p-1', revision: 3, approved: true },
      piSource: { actualTag: 'tag', eventFrameId: 'ef-1' },
    });
  });

  it('reads stored JSON text and keeps a given unit of measure', () => {
    expect(
      parseDeclaredFigures(JSON.stringify({ shortfall: 2, uom: 'kg' })),
    ).toEqual({
      ...FIGURES,
      planned: null,
      actual: null,
      shortfall: 2,
      uom: 'kg',
    });
  });

  it('5.4 (P05): a missing uom stays null — no t default', () => {
    expect(
      parseDeclaredFigures({
        planned: '336',
        actual: '321.4',
        shortfall: '14.6',
      })?.uom,
    ).toBeNull();
  });

  it('reads the weigher fault and the quality note of a gateway declaration (P3 3.3b), tolerantly', () => {
    expect(
      parseDeclaredFigures({
        shortfall: 54,
        measurementQuality: 'SUBSTITUTED',
        weigherFault: true,
        qualityNote: 'actual = bagged t + silo change',
      }),
    ).toMatchObject({
      measurementQuality: 'SUBSTITUTED',
      weigherFault: true,
      qualityNote: 'actual = bagged t + silo change',
    });
    expect(
      parseDeclaredFigures({
        shortfall: 1,
        weigherFault: 'yes',
        qualityNote: 7,
      }),
    ).toMatchObject({ weigherFault: null, qualityNote: null });
  });

  it.each([
    null,
    undefined,
    5,
    [],
    'not json',
    {},
    { shortfall: 'x' },
    { shortfall: null },
  ])('is null for %p (no readable shortfall)', (raw) => {
    expect(parseDeclaredFigures(raw)).toBeNull();
  });
});

describe('declaredIdentityGap', () => {
  it('is planned - actual - shortfall', () => {
    expect(declaredIdentityGap(FIGURES)).toBe(0);
    expect(declaredIdentityGap({ ...FIGURES, shortfall: 5 })).toBe(2.5);
    expect(declaredIdentityGap({ ...FIGURES, shortfall: 10 })).toBe(-2.5);
  });

  it('has no binary float noise for non-dyadic decimals', () => {
    const gap = (planned: number, actual: number, shortfall: number) =>
      declaredIdentityGap({ ...FIGURES, planned, actual, shortfall });
    expect(gap(100.1, 90.05, 10.05)).toBe(0);
    expect(gap(1234.56, 1200.12, 34.44)).toBe(0);
  });

  it('is 0 when planned or actual is missing (nothing to check)', () => {
    expect(declaredIdentityGap({ ...FIGURES, planned: null })).toBe(0);
    expect(declaredIdentityGap({ ...FIGURES, actual: null })).toBe(0);
  });
});

describe('isDeclaredConfirmed', () => {
  it('is true only for the OT CONFIRMED and CORRECTED statuses (I18)', () => {
    expect(DECLARED_CONFIRMED_STATUSES).toEqual(['CONFIRMED', 'CORRECTED']);
    expect(isDeclaredConfirmed(null)).toBe(false);
    expect(isDeclaredConfirmed(FIGURES)).toBe(false);
    expect(
      ['CONFIRMED', 'CORRECTED', 'DETECTED', 'CANCELLED'].map((sourceStatus) =>
        isDeclaredConfirmed({ ...FIGURES, sourceStatus }),
      ),
    ).toEqual([true, true, false, false]);
  });
});
