import { describe, expect, it } from 'vitest';
import { parseFilters } from '@/features/downtime-analysis/model/downtime-filters';
import { parseEventFilters } from '@/features/event-hub/model/event-url';
import { rangeFromParams } from '@/features/integration-console/historian/use-historian-params';
import { windowFromParams } from '@/features/master-data/reliability/shared/use-plant-window';
import { parseScope } from '@/features/pla-analytics/model/analytics-scope';

/**
 * Links written before Task 1.2 may carry a date-only or a seconds-less window. The server now refuses both
 * (R4), so every page that reads `from` / `to` from its address sends them in the API's shape instead.
 */
const NOW = Date.parse('2026-11-20T08:00:00.000Z');
const DATE_ONLY = new URLSearchParams('from=2026-11-01&to=2026-11-15');
// a raw `+` in a hand-written link decodes to a space; `%2B` stays a plus
const SECONDS_LESS = new URLSearchParams('from=2026-11-01T06:00%2B03:30&to=2026-11-15T06:00+03:30');
const DAY_WINDOW = { from: '2026-11-01T00:00:00.000Z', to: '2026-11-15T00:00:00.000Z' };
const SHIFT_WINDOW = { from: '2026-11-01T02:30:00.000Z', to: '2026-11-15T02:30:00.000Z' };

const pick = ({ from, to }: { from: string | null; to: string | null }) => ({ from, to });

describe('old and hand-edited window links are sent in the API shape (R4)', () => {
  it('Event Hub', () => {
    expect(pick(parseEventFilters(DATE_ONLY, NOW))).toEqual(DAY_WINDOW);
    expect(pick(parseEventFilters(SECONDS_LESS, NOW))).toEqual(SHIFT_WINDOW);
  });

  it('Downtime analysis', () => {
    expect(pick(parseFilters(DATE_ONLY, NOW))).toEqual(DAY_WINDOW);
    expect(pick(parseFilters(SECONDS_LESS, NOW))).toEqual(SHIFT_WINDOW);
  });

  it('PLA analytics', () => {
    expect(pick(parseScope(DATE_ONLY, NOW))).toEqual(DAY_WINDOW);
    expect(pick(parseScope(SECONDS_LESS, NOW))).toEqual(SHIFT_WINDOW);
  });

  it('reliability windows and the historian trend', () => {
    expect(windowFromParams(DATE_ONLY)).toEqual(DAY_WINDOW);
    expect(windowFromParams(SECONDS_LESS)).toEqual(SHIFT_WINDOW);
    expect(rangeFromParams(DATE_ONLY, NOW)).toEqual(DAY_WINDOW);
    expect(rangeFromParams(SECONDS_LESS, NOW)).toEqual(SHIFT_WINDOW);
  });

  it('an offset-less time is not guessed in the browser zone: the page falls back to its default window', () => {
    const offsetLess = new URLSearchParams('from=2026-11-01T06:00:00&to=2026-11-15T06:00:00');
    expect(windowFromParams(offsetLess)).toBeNull();
    expect(parseFilters(offsetLess, NOW).from).not.toBe('2026-11-01T06:00:00');
  });
});
