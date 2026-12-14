import { describe, expect, it } from 'vitest';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { headerWindowBounds, isCustomRange, withoutCustomRange } from './report-window';

const DAY_MS = 86_400_000;
/** Production days starting 06:00 UTC, oldest first, ending with the day that ended at `lastEnd`. */
function daysUpTo(lastEnd: number, count: number): PlantDay[] {
  return Array.from({ length: count }, (_, index) => {
    const end = lastEnd - (count - 1 - index) * DAY_MS;
    return { start: new Date(end - DAY_MS).toISOString(), end: new Date(end).toISOString() } as PlantDay;
  });
}

const live = (key: '24h' | '7d' | '30d' | '3m' | '1y') => ({ key, offset: 0 });
/** a plant on UTC whose production days start 06:00, like the days above */
const CLOCK = { timeZone: 'UTC', dayStart: '06:00', calendarSystem: 'gregorian' as const };

describe('Reports window (owner P01 D2, 13 Dec 2026)', () => {
  it('dates no header preset names are the page range; a header preset’s own dates are not', () => {
    expect(isCustomRange(new URLSearchParams('from=2026-10-01&to=2026-10-08&window=dates'))).toBe(true);
    expect(isCustomRange(new URLSearchParams('from=2026-10-01&to=2026-10-08'))).toBe(true);
    expect(isCustomRange(new URLSearchParams('from=2026-10-01&to=2026-10-08&window=90d'))).toBe(true);
    expect(isCustomRange(new URLSearchParams('from=2026-10-01&to=2026-10-08&window=30d'))).toBe(false);
    expect(isCustomRange(new URLSearchParams('window=dates'))).toBe(false);
  });

  it('the header window is the whole production days that ended by its end; 24 h is the last whole day', () => {
    const lastEnd = Date.parse('2026-12-13T06:00:00.000Z');
    const days = daysUpTo(lastEnd, 400);
    const now = Date.parse('2026-12-13T10:17:00.000Z');
    expect(headerWindowBounds(live('7d'), now, { days })).toEqual({ from: '2026-12-06T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds(live('24h'), now, { days })).toEqual({ from: '2026-12-12T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds(live('1y'), now, { days })).toEqual({ from: '2025-12-13T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
  });

  it('a month preset is whole plant months cut to the server days: 1 Jan 06:00 → the last whole production day (owner 14 Dec 2026)', () => {
    const days = daysUpTo(Date.parse('2026-12-13T06:00:00.000Z'), 400);
    const now = Date.parse('2026-12-13T10:17:00.000Z');
    expect(headerWindowBounds(live('1y'), now, { days, clock: CLOCK })).toEqual({ from: '2026-01-01T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds(live('3m'), now, { days, clock: CLOCK })).toEqual({ from: '2026-10-01T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds(live('3m'), now, { clock: CLOCK })).toEqual({ from: '2026-10-01T06:00:00.000Z', to: '2026-12-13T10:17:00.000Z' });
  });

  it('without the server’s days, or when they do not reach back, the rolling bounds stay', () => {
    const now = Date.parse('2026-12-13T10:17:00.000Z');
    expect(headerWindowBounds(live('7d'), now)).toEqual({ from: '2026-12-06T10:17:00.000Z', to: '2026-12-13T10:17:00.000Z' });
    expect(headerWindowBounds(live('30d'), now, { days: daysUpTo(Date.parse('2026-12-13T06:00:00.000Z'), 5) }).to).toBe('2026-12-13T10:17:00.000Z');
  });

  it('dropping the page range keeps every other parameter', () => {
    expect(withoutCustomRange(new URLSearchParams('from=a&to=b&window=dates&units=u1&view=daily')).toString()).toBe('units=u1&view=daily');
  });
});
