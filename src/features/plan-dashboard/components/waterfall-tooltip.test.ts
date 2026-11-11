import { describe, expect, it } from 'vitest';
import { waterfallTooltipEntry } from '../model/waterfall-tooltip';

/** Owner text rule (11 Nov 2026): the tooltip names the bar and its value ("Quality loss: −15.00 t"), never the data key ("range"). */
describe('waterfall tooltip', () => {
  const format = (value: string | null | undefined) => (value === null || value === undefined ? '—' : Number(value).toFixed(2));

  it('a loss bar reads its name and its change with the unit', () => {
    const bar = { key: 'quality', label: 'Quality loss', kind: 'step', delta: '-15', start: '1267', end: '1252' } as const;
    expect(waterfallTooltipEntry({ name: 'Quality loss', bar }, format, ' t')).toEqual(['-15.00 t', 'Quality loss']);
  });

  it('a total bar reads its end value', () => {
    const bar = { key: 'target', label: 'Plan target', kind: 'total', delta: null, start: '0', end: '1392' } as const;
    expect(waterfallTooltipEntry({ name: 'Plan target', bar }, format, ' t')).toEqual(['1392.00 t', 'Plan target']);
  });
});
