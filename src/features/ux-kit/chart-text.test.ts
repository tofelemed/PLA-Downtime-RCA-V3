import { describe, expect, it } from 'vitest';
import { slantedAxisRoom, tickFormatterOf } from './chart-text';

describe('tickFormatterOf', () => {
  it("shows each row's own tick for its label, and an unknown label as it is", () => {
    const format = tickFormatterOf([{ label: '17 Oct 2026', tick: '17 Oct' }, { label: '18 Oct 2026' }]);
    expect(format('17 Oct 2026')).toBe('17 Oct');
    expect(format('18 Oct 2026')).toBe('18 Oct 2026');
    expect(format('other')).toBe('other');
  });
});

/** UI review 39.5: no slanted Pareto tick is clipped, at any width. */
describe('slantedAxisRoom', () => {
  it('keeps the plain margin and height for short codes', () => {
    expect(slantedAxisRoom(['GEARBOX', 'SPEED-LOSS'], 80, 64)).toEqual({ left: 8, height: 64 });
  });

  it('widens the left margin for a long first tick and raises the axis for the longest', () => {
    const room = slantedAxisRoom(['ABCDEFGHIJKLMNOPQ…', 'B'], 48, 64);
    // 18 characters at 11 px and 0.7 em, slanted 35°: about 114 px across and 80 px down
    expect(room.left).toBeGreaterThanOrEqual(114 - 48);
    expect(room.height).toBeGreaterThanOrEqual(80);
  });
});
