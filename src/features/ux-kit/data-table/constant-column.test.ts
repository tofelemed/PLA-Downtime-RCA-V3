import { describe, expect, it } from 'vitest';
import { sharedValueOf } from './constant-column';

/** UI review X6 (owner page rules): a column whose value is the same on every row drops out and is named once. */
describe('sharedValueOf (constant columns, UI review X6)', () => {
  it('returns the value every row shares, judged on the rows and not on the plant', () => {
    expect(sharedValueOf([{ unit: 'u1' }, { unit: 'u1' }], (row) => row.unit)).toBe('u1');
  });

  it('is undefined when the rows differ or there are none', () => {
    expect(sharedValueOf([{ unit: 'u1' }, { unit: 'u2' }], (row) => row.unit)).toBeUndefined();
    expect(sharedValueOf([] as Array<{ unit: string }>, (row) => row.unit)).toBeUndefined();
  });

  it('a shared null is a shared value (e.g. "not set" on every row)', () => {
    expect(sharedValueOf([{ rate: null }, { rate: null }], (row) => row.rate)).toBeNull();
  });
});
