import { describe, expect, it } from 'vitest';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { parseScope } from './analytics-scope';
import { RECENT_COLUMNS, recentDayRows, recentTailQuery } from './statement-recent-days';

const row = (periodId: string, localDate: string, shiftName: string | null = null): LossStatementRowView => ({
  periodId, planId: null, unitId: 'u1', unitName: null, localDate, shiftName, grain: shiftName ? 'shift' : 'day', basis: null, revisionState: null, statement: null,
});

const ids = (rows: LossStatementRowView[]) => rows.map((r) => r.periodId);

describe('Recent days (owner 13 Dec 2026, round 2)', () => {
  it('the two latest days before today, newest day first, each day’s periods in server order', () => {
    const rows = [row('27', '2026-10-27'), row('28a', '2026-10-28', 'A'), row('28b', '2026-10-28', 'B'), row('29a', '2026-10-29', 'A'), row('29b', '2026-10-29', 'B'), row('30', '2026-10-30')];
    expect(ids(recentDayRows(rows, '2026-10-30'))).toEqual(['29a', '29b', '28a', '28b']);
  });

  it('tops up with today when the window holds fewer earlier days; without a clock, the latest two', () => {
    expect(ids(recentDayRows([row('29', '2026-10-29'), row('30', '2026-10-30')], '2026-10-30'))).toEqual(['30', '29']);
    expect(ids(recentDayRows([row('30', '2026-10-30')], '2026-10-30'))).toEqual(['30']);
    expect(ids(recentDayRows([row('28', '2026-10-28'), row('29', '2026-10-29'), row('30', '2026-10-30')], null))).toEqual(['30', '29']);
    expect(recentDayRows([], '2026-10-30')).toEqual([]);
  });

  it('the tail request: the last four plant days of a long window, the whole of a short one, one page of 200', () => {
    const long = parseScope(new URLSearchParams('from=2026-10-01T02:30:00.000Z&to=2026-10-31T02:30:00.000Z&window=dates&units=u1'), 0);
    expect(recentTailQuery(long)).toMatchObject({ from: '2026-10-27T02:30:00.000Z', to: '2026-10-31T02:30:00.000Z', unitIds: ['u1'], limit: 200 });
    const short = parseScope(new URLSearchParams('from=2026-10-29T02:30:00.000Z&to=2026-10-31T02:30:00.000Z&window=dates'), 0);
    expect(recentTailQuery(short).from).toBe('2026-10-29T02:30:00.000Z');
  });

  it('five figures, unaccounted always among them', () => {
    expect(RECENT_COLUMNS.map((column) => column.key)).toEqual(['planned', 'actual', 'shortfall', 'netAccounted', 'unaccounted']);
  });
});
