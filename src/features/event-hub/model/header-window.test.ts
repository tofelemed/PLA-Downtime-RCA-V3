import { describe, expect, it } from 'vitest';
import { hasPageWindow, parseEventFilters, toEventSearchParams } from './event-url';
import { withHeaderWindow, withoutPageWindow } from './header-window';

const NOW = Date.parse('2026-12-07T15:41:00.000Z');
const HOUR = 3_600_000;
const parsed = () => parseEventFilters(new URLSearchParams(), NOW);

/** Owner P01 D2: the Event Hub lists under the header's window unless the page holds its own range. */
describe('Event Hub header window', () => {
  it('the live header window ends now plus the rolling look-ahead and is never written to the address', () => {
    const state = withHeaderWindow(parsed(), { key: '7d', offset: 0, custom: null }, NOW);
    expect(state.from).toBe('2026-11-30T15:41:00.000Z');
    expect(state.to).toBe('2026-12-07T16:41:00.000Z');
    expect(state.headerWindow).toBe('live');
    expect(state.relativeWindow).toBeNull();
    const params = toEventSearchParams(state);
    expect(params.has('from') || params.has('to') || params.has('window')).toBe(false);
  });

  it('stepped back with ‹, the window keeps its length and ends before now', () => {
    const state = withHeaderWindow(parsed(), { key: '7d', offset: 1, custom: null }, NOW);
    expect(Date.parse(state.to) - Date.parse(state.from)).toBe(7 * 24 * HOUR);
    expect(Date.parse(state.to)).toBeLessThan(NOW);
    expect(state.headerWindow).toBe('stepped');
  });

  it('1 year lists whole plant months: from the day start of 1 Jan to now plus the look-ahead (owner 14 Dec 2026)', () => {
    const clock = { timeZone: 'Asia/Tehran', dayStart: '06:00', calendarSystem: 'gregorian' as const };
    const state = withHeaderWindow(parsed(), { key: '1y', offset: 0, custom: null }, NOW, clock);
    expect([state.from, state.to, state.windowLabel, state.headerWindow]).toEqual(['2026-01-01T02:30:00.000Z', '2026-12-07T16:41:00.000Z', '1 year', 'live']);
  });

  it("the header's custom range lists exactly the picked production days and is never written to the address", () => {
    const custom = { from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' };
    const state = withHeaderWindow(parsed(), { key: '7d', offset: 0, custom }, NOW);
    expect([state.from, state.to, state.windowLabel, state.headerWindow]).toEqual([custom.from, custom.to, 'Custom range', 'custom']);
    const params = toEventSearchParams(state);
    expect(params.has('from') || params.has('to') || params.has('window')).toBe(false);
  });

  it('only chosen bounds or a page-only rolling key count as the page window', () => {
    expect(hasPageWindow(new URLSearchParams())).toBe(false);
    expect(hasPageWindow(new URLSearchParams('window=30d'))).toBe(false);
    expect(hasPageWindow(new URLSearchParams('window=8h'))).toBe(true);
    expect(hasPageWindow(new URLSearchParams('from=2026-10-17T06:00:00.000Z&to=2026-10-18T06:00:00.000Z'))).toBe(true);
  });

  it('dropping the page window keeps the other filters', () => {
    const next = withoutPageWindow(new URLSearchParams('from=a&to=b&window=Custom%20range&unitId=u1'));
    expect(next.toString()).toBe('unitId=u1');
  });
});
