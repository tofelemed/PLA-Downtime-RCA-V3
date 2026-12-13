import { describe, expect, it } from 'vitest';
import type { OeeReportView } from '@/api/v2/types/reports';
import { withMonthTicks, type SeriesRowModel } from './series';
import { shiftRowsOnTimeAxis, shiftSeriesOf } from './shift-series';

const kpi = (metric: string, value: string | null) => ({ metric, value, numerator: null, denominator: null, unit: 'ratio', quality: 'ok', reason: null, rows: 1, missing: 0 });
const group = (key: string, oee: string | null) => ({ key, label: null, metrics: [kpi('oee', oee), kpi('availability', '0.9')] });
const REPORT = {
  policy: 'operational',
  label: 'OEE',
  groupBy: 'shift',
  total: [],
  calculationRunIds: [],
  groups: [group('2026-11-01 Day', '0.95'), group('2026-11-01 Night', '0.96'), group('2026-11-03 Night', null)],
} as unknown as OeeReportView;

describe('OEE by shift on a day axis (owner 13 Dec 2026, round 3)', () => {
  it('one series per shift, in the order they first appear', () => {
    expect(shiftSeriesOf(REPORT)).toEqual([{ key: 'shift-0', label: 'Day' }, { key: 'shift-1', label: 'Night' }]);
    expect(shiftSeriesOf(undefined)).toEqual([]);
  });

  it('one row per day with each shift\'s server value; a missing day is a gap, a missing value stays null', () => {
    const rows = shiftRowsOnTimeAxis(REPORT, 'oee', {});
    expect(rows.map((row) => [row.label, row.tick, Boolean(row.gap)])).toEqual([['1 Nov 2026', '1 Nov', false], ['2 Nov 2026', '2 Nov', true], ['3 Nov 2026', '3 Nov', false]]);
    expect(rows[0].values).toEqual({ 'shift-0': '0.95', 'shift-1': '0.96' });
    expect(rows[2].values).toEqual({ 'shift-1': null });
    expect(shiftRowsOnTimeAxis(REPORT, 'availability', {})[0].values).toEqual({ 'shift-0': '0.9', 'shift-1': '0.9' });
  });
});

describe('withMonthTicks (owner 13 Dec 2026: a long trend reads as its months)', () => {
  const days = (count: number, start = Date.UTC(2026, 9, 1)): SeriesRowModel[] =>
    Array.from({ length: count }, (_, index) => {
      const date = new Date(start + index * 86_400_000);
      const month = date.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
      return { label: `${date.getUTCDate()} ${month} ${date.getUTCFullYear()}`, tick: `${date.getUTCDate()} ${month}`, values: {} };
    });

  it('a month or two of days keeps its day ticks', () => {
    expect(withMonthTicks(days(62)).some((row) => row.major)).toBe(false);
  });

  it('a longer axis marks the first day of each month, read as the month; the year only across years', () => {
    const rows = withMonthTicks(days(80));
    expect(rows.filter((row) => row.major).map((row) => row.tick)).toEqual(['Oct', 'Nov', 'Dec']);
    expect(rows[1].tick).toBe('2 Oct');
    const across = withMonthTicks(days(70, Date.UTC(2026, 10, 15)));
    expect(across.filter((row) => row.major).map((row) => row.tick)).toEqual(['Nov 2026', 'Dec 2026', 'Jan 2027']);
  });
});
