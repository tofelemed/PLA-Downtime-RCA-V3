import { describe, expect, it } from 'vitest';
import { bandSummaryOf, unitsSummaryOf, windowSummaryOf } from './band-summary';

/** UI review X2: on a phone the band folds into one button that says what it is set to, in its controls' words. */
describe('band summary (UI review X2)', () => {
  it('names the units as the search field does: all, the one unit, or a count', () => {
    const nameOf = (id: string) => (id === 'u1' ? 'HDPE Extruder 1' : id);
    expect(unitsSummaryOf([], nameOf)).toBe('All units');
    expect(unitsSummaryOf(['u1'], nameOf)).toBe('HDPE Extruder 1');
    expect(unitsSummaryOf(['u1', 'u2', 'u3'], nameOf)).toBe('3 units');
  });

  it('a preset window keeps its label; chosen dates read as the plant-day range', () => {
    expect(windowSummaryOf('Last 30 days', '13 Oct – 11 Nov 2026')).toBe('Last 30 days');
    expect(windowSummaryOf('Chosen dates', '13 Oct – 11 Nov 2026')).toBe('13 Oct – 11 Nov 2026');
    expect(windowSummaryOf('', '13 Oct – 11 Nov 2026')).toBe('13 Oct – 11 Nov 2026');
  });

  it('joins units, window, ledger and revision, leaving out what the band does not show', () => {
    expect(bandSummaryOf({ units: 'All units', window: 'Last 30 days', approvedOnly: false })).toBe('All units · Last 30 days · Include drafts');
    expect(bandSummaryOf({ units: 'All units', window: 'Last 7 days', ledger: 'capacity', approvedOnly: true })).toBe('All units · Last 7 days · Capacity · Approved only');
    expect(bandSummaryOf({ units: '2 units', window: 'Last 7 days' })).toBe('2 units · Last 7 days');
  });
});
