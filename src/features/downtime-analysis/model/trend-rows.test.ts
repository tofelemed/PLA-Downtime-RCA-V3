import { describe, expect, it } from 'vitest';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { SCHEDULE_CLASSES } from './downtime-filters';
import { tooltipValue, trendPoints } from './trend-rows';

/** Page 16 ruling 10 (downtime-sme G11): a class without a figure in a drawn day is no segment and "—", never 0. */
describe('trend points', () => {
  it('trendPoints leaves a missing class null', () => {
    const [point] = trendPoints([{ key: '2026-10-17', label: '17 Oct', values: { unplanned: '5400' } }], SCHEDULE_CLASSES);
    expect(point).toEqual({ label: '17 Oct', planned: null, unplanned: 5400, external: null, unknown: null });
  });

  it('an explicit 0 from the report stays 0', () => {
    const [point] = trendPoints([{ key: '2026-10-17', label: '17 Oct', values: { planned: '0', unplanned: '5400' } }], ['planned', 'unplanned']);
    expect(point).toEqual({ label: '17 Oct', planned: 0, unplanned: 5400 });
  });

  it('one point per row, in the rows’ order', () => {
    const points = trendPoints(
      [
        { key: '2026-10-17', label: '17 Oct', values: { unplanned: '5400' } },
        { key: '2026-10-18', label: '18 Oct', values: { planned: '3600', unplanned: '6720' } },
      ],
      ['planned', 'unplanned'],
    );
    expect(points.map((point) => point.label)).toEqual(['17 Oct', '18 Oct']);
    expect(points[1]).toEqual({ label: '18 Oct', planned: 3600, unplanned: 6720 });
  });

  it('tooltipValue', () => {
    const format = (value: unknown) => formatDuration(Number(value), 'long');
    expect(tooltipValue(null, format)).toBe('—');
    expect(tooltipValue(undefined, format)).toBe('—');
    expect(tooltipValue(5400, format)).toBe('1 h 30 min');
    expect(tooltipValue(0, format)).toBe(format(0));
  });
});
