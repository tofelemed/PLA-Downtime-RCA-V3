import { normUom, sameUom, uomEquals, uomKey } from './uom';

describe('units of measure compared one way (5.4, D-P5-5)', () => {
  it('normalises by removing whitespace and lower-casing (the old rule)', () => {
    expect(normUom(' T / H ')).toBe('t/h');
  });

  it('compares ignoring case and whitespace; a missing unit never matches', () => {
    expect([
      sameUom('T', 't'),
      sameUom(' t ', 't'),
      sameUom('t / h', 't/h'),
      sameUom('kg', 't'),
      sameUom(null, 't'),
      sameUom('t', undefined),
    ]).toEqual([true, true, true, false, false, false]);
  });

  it('uomEquals: two missing units are equal; one missing is not', () => {
    expect([
      uomEquals(null, null),
      uomEquals(undefined, null),
      uomEquals(null, 't'),
      uomEquals('T ', 't'),
    ]).toEqual([true, true, false, true]);
  });

  it('M7: a blank unit groups with the missing ones (null), never as its own empty group', () => {
    expect([uomKey(null), uomKey(''), uomKey('  '), uomKey(' T ')]).toEqual([
      null,
      null,
      null,
      't',
    ]);
  });
});
