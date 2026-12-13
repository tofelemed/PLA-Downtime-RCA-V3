import { describe, expect, it } from 'vitest';
import { shiftLinesOf, shiftRowsOf } from './shift-trend';
import type { TrendRow } from './trend-rows';

const ROWS: TrendRow[] = [
  { key: '2026-11-01 Day', label: '1 Nov Day', values: { unplanned: '3600', planned: '600' } },
  { key: '2026-11-01 Night', label: '1 Nov Night', values: { planned: '1200' } },
  { key: '2026-11-03 Day', label: '3 Nov Day', values: { unplanned: '0' } },
];

/** Owner 13 Dec 2026 (the PLA by-shift ruling): by shift, one line per shift for one class on a day axis; gaps, never zeros. */
describe('shift trend', () => {
  it('one line per shift, in first-seen order', () => {
    expect(shiftLinesOf(ROWS)).toEqual([{ key: 'shift-0', label: 'Day' }, { key: 'shift-1', label: 'Night' }]);
  });

  it('one row per production day with the class value per shift; a missing value or day is a gap', () => {
    const rows = shiftRowsOf(ROWS, 'unplanned', {});
    expect(rows.map((row) => [row.label, row.gap ?? false])).toEqual([['1 Nov 2026', false], ['2 Nov 2026', true], ['3 Nov 2026', false]]);
    expect(rows[0].values).toEqual({ 'shift-0': '3600', 'shift-1': null });
    expect(rows[1].values).toEqual({});
    expect(rows[2].values).toEqual({ 'shift-0': '0' });
  });
});
