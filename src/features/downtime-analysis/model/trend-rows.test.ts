import { describe, expect, it } from 'vitest';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { SCHEDULE_CLASSES } from './downtime-filters';
import { tooltipValue, trendChartRows, trendPoints } from './trend-rows';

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

/** UI review 39.5: the trend chart's axis is a time scale; the values table keeps the server rows. */
describe('trend chart rows', () => {
  const rows = [
    { key: '2026-10-17', label: '17 Oct 2026', values: { unplanned: '5400' } },
    { key: '2026-10-20', label: '20 Oct 2026', values: { planned: '600' } },
  ];

  it('puts an empty row on each missing day, with no value, and ticks without the year', () => {
    const chart = trendChartRows(rows, 'day', {});
    expect(chart.map((row) => [row.key, row.gap ?? false])).toEqual([
      ['2026-10-17', false],
      ['2026-10-18', true],
      ['2026-10-19', true],
      ['2026-10-20', false],
    ]);
    expect(chart[1]).toMatchObject({ label: '18 Oct 2026', tick: '18 Oct', values: {} });
    expect(chart[0]).toMatchObject({ label: '17 Oct 2026', tick: '17 Oct', values: { unplanned: '5400' } });
    expect(trendPoints(chart, ['unplanned'])[1]).toEqual({ label: '18 Oct 2026', unplanned: null });
  });

  it('a label the server named itself is its own tick', () => {
    expect(trendChartRows([{ key: '2026-10-17 A', label: 'Shift A of 17 Oct', values: {} }], 'shift', {})[0].tick).toBe('Shift A of 17 Oct');
  });
});
