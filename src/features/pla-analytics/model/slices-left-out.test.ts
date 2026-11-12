import { describe, expect, it } from 'vitest';
import { slicesLeftOutText } from './slices-left-out';

const total = (uom: string | null, excludedSlices: number) => ({ uom, excludedSlices });

describe('slices left out of the unaccounted trend (page 4 ruling 7)', () => {
  it('one unit of measure: the count and the reason', () => {
    expect(slicesLeftOutText([total('t', 4)])).toBe('4 product parts of periods left out (target or actual unknown)');
    expect(slicesLeftOutText([total('t', 1)])).toBe('1 product part of a period left out (target or actual unknown)');
  });

  it('ignores the total without a unit: those periods have no calculation and are counted as missing', () => {
    expect(slicesLeftOutText([total('t', 4), total(null, 3)])).toBe('4 product parts of periods left out (target or actual unknown)');
    expect(slicesLeftOutText([total(null, 3)])).toBeNull();
  });

  it('several units of measure: listed per unit, never summed', () => {
    expect(slicesLeftOutText([total('t', 4), total('m³', 1)])).toBe('product parts of periods left out (target or actual unknown): 4 in t, 1 in m³');
  });

  it('nothing when no slice is left out', () => {
    expect(slicesLeftOutText([total('t', 0), total('m³', 0)])).toBeNull();
    expect(slicesLeftOutText([])).toBeNull();
  });

  it('counts in the plant digits', () => {
    expect(slicesLeftOutText([total('t', 4)], 'persian')).toBe('۴ product parts of periods left out (target or actual unknown)');
  });
});
