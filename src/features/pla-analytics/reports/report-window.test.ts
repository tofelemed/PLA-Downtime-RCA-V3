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
    expect(headerWindowBounds('7d', now, days)).toEqual({ from: '2026-12-06T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds('24h', now, days)).toEqual({ from: '2026-12-12T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
    expect(headerWindowBounds('1y', now, days)).toEqual({ from: '2025-12-13T06:00:00.000Z', to: '2026-12-13T06:00:00.000Z' });
  });

  it('without the server’s days, or when they do not reach back, the rolling bounds stay', () => {
    const now = Date.parse('2026-12-13T10:17:00.000Z');
    expect(headerWindowBounds('7d', now, undefined)).toEqual({ from: '2026-12-06T10:17:00.000Z', to: '2026-12-13T10:17:00.000Z' });
    expect(headerWindowBounds('30d', now, daysUpTo(Date.parse('2026-12-13T06:00:00.000Z'), 5)).to).toBe('2026-12-13T10:17:00.000Z');
  });

  it('dropping the page range keeps every other parameter', () => {
    expect(withoutCustomRange(new URLSearchParams('from=a&to=b&window=dates&units=u1&view=daily')).toString()).toBe('units=u1&view=daily');
  });
});
