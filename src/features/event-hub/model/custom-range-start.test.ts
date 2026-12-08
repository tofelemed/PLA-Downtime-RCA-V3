import { describe, expect, it } from 'vitest';
import { customRangeStart } from './event-filters';
import { parseEventFilters } from './event-url';

const NOW = Date.parse('2026-12-07T15:41:00.000Z');

/** Role check #4: "Custom range…" starts from the window as shown, so a rolling window's To is now, not now + 1 h. */
describe('custom range prefill', () => {
  it('a rolling "Last 30 days" prefills To with now (plant clock instant), without the list look-ahead', () => {
    const range = customRangeStart(parseEventFilters(new URLSearchParams('window=30d'), NOW));
    expect(range.to).toBe('2026-12-07T15:41:00.000Z');
    expect(range.from).toBe('2026-11-07T15:41:00.000Z');
  });

  it('chosen bounds are kept as they are', () => {
    const url = 'from=2026-10-17T06:00:00.000Z&to=2026-10-18T06:00:00.000Z&window=Custom%20range';
    expect(customRangeStart(parseEventFilters(new URLSearchParams(url), NOW))).toEqual({ from: '2026-10-17T06:00:00.000Z', to: '2026-10-18T06:00:00.000Z' });
  });
});
