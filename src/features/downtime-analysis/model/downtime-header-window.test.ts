import { describe, expect, it } from 'vitest';
import { parseFilters, previousWindow, toSearchParams } from './downtime-filters';
import { hasPageWindow, headerWindowOf, withoutPageWindow } from './downtime-header-window';

const NOW = Date.parse('2026-12-07T15:41:00.000Z');
const HOUR = 3_600_000;
const PICKED = { from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' };
const withHeader = (header: Parameters<typeof headerWindowOf>[0]) => ({ ...parseFilters(new URLSearchParams('units=u1'), NOW), ...headerWindowOf(header, NOW) });

/** Owner 13 Dec 2026, round 3: the downtime pages read the header window (a preset or a custom range). */
describe('Downtime header window', () => {
  it('a custom range is exactly the picked production days, as chosen dates, and never written to the address', () => {
    const filters = withHeader({ key: '30d', offset: 0, custom: PICKED });
    expect([filters.from, filters.to, filters.windowLabel, filters.relativeWindow]).toEqual([PICKED.from, PICKED.to, 'Chosen dates', null]);
    expect(toSearchParams(filters).toString()).toBe('units=u1');
  });

  it('a preset the pages know stays rolling under its key (links carry it); a longer one is explicit bounds', () => {
    const rolling = withHeader({ key: '30d', offset: 0, custom: null });
    expect([rolling.relativeWindow, rolling.windowLabel]).toEqual(['30d', 'Last 30 days']);
    expect(Date.parse(rolling.to) - Date.parse(rolling.from)).toBe(30 * 24 * HOUR);
    const quarter = withHeader({ key: '3m', offset: 0, custom: null });
    expect([quarter.relativeWindow, quarter.windowLabel]).toEqual([null, '3 months']);
    expect(Date.parse(quarter.to) - Date.parse(quarter.from)).toBe(2184 * HOUR);
    expect(toSearchParams(quarter).has('from')).toBe(false);
  });

  it('a month preset is whole plant months from the plant clock: 1 year = 1 Jan 06:00 → now (owner 14 Dec 2026)', () => {
    const clock = { timeZone: 'Asia/Tehran', dayStart: '06:00', calendarSystem: 'gregorian' as const };
    const year = headerWindowOf({ key: '1y', offset: 0, custom: null }, NOW, clock);
    expect([year.from, year.to, year.windowLabel, year.relativeWindow]).toEqual(['2026-01-01T02:30:00.000Z', '2026-12-07T15:41:00.000Z', '1 year', null]);
  });

  it("the previous-window comparison is the page's own dates, so its drills carry them", () => {
    const previous = previousWindow(withHeader({ key: '30d', offset: 0, custom: PICKED }));
    expect(toSearchParams(previous).get('to')).toBe(PICKED.from);
  });

  it("only a link's bounds or a key the header does not offer count as the page's window", () => {
    expect(hasPageWindow(new URLSearchParams())).toBe(false);
    expect(hasPageWindow(new URLSearchParams('window=7d'))).toBe(false);
    expect(hasPageWindow(new URLSearchParams('window=90d'))).toBe(true);
    expect(hasPageWindow(new URLSearchParams(`from=${PICKED.from}&to=${PICKED.to}&window=Chosen%20dates`))).toBe(true);
    expect(withoutPageWindow(new URLSearchParams(`from=a&to=b&window=Chosen%20dates&units=u1`)).toString()).toBe('units=u1');
  });
});
