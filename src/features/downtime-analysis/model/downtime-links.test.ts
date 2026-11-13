import { describe, expect, it } from 'vitest';
import { parseFilters } from './downtime-filters';
import { stopRecordsHref, stopsToCodeHref, tileDrill } from './downtime-links';

const NOW = Date.parse('2026-11-12T00:00:00.000Z');
const ROLLING = parseFilters(new URLSearchParams('window=30d&units=u1&products=p1&shifts=Day&crews=c1&micro=1&approved=1&reasons=r1&metric=frequency'), NOW);
const CHOSEN = parseFilters(new URLSearchParams('from=2026-10-13T02:30:00.000Z&to=2026-11-12T02:30:00.000Z&window=Chosen%20dates&units=u1,u2&class=planned'), NOW);

const parts = (href: string) => {
  const url = new URL(href, 'http://app');
  return { path: url.pathname, params: url.searchParams };
};

/** Page 13 ruling 16: tiles drill with existing routes and filters only. */
describe('downtime drill links', () => {
  it('stop records keep the filters and add the class', () => {
    const { path, params } = parts(stopRecordsHref(ROLLING, { scheduleClass: 'planned' }));
    expect(path).toBe('/downtime/stops');
    expect(params.get('class')).toBe('planned');
    expect(params.get('units')).toBe('u1');
    expect(params.get('window')).toBe('30d');
    expect(params.has('reasons')).toBe(false);
    const chosen = parts(stopRecordsHref(CHOSEN));
    expect(chosen.params.get('from')).toBe('2026-10-13T02:30:00.000Z');
    expect(chosen.params.get('to')).toBe('2026-11-12T02:30:00.000Z');
    expect(chosen.params.get('class')).toBe('planned');
  });

  it('unit-narrowed for the calendar basis', () => {
    expect(parts(stopRecordsHref(CHOSEN, { unitIds: ['u2'] })).params.get('units')).toBe('u2');
  });

  it('to code: the uncoded stops of the same units and window, nothing else', () => {
    const rolling = parts(stopsToCodeHref(ROLLING));
    expect(rolling.path).toBe('/events');
    expect(rolling.params.get('kinds')).toBe('downtime');
    expect(rolling.params.get('coding')).toBe('uncoded');
    expect(rolling.params.get('units')).toBe('u1');
    expect(rolling.params.get('window')).toBe('30d');
    for (const key of ['approved', 'products', 'class', 'shifts', 'crews', 'micro', 'from', 'to']) expect(rolling.params.has(key)).toBe(false);
    const chosen = parts(stopsToCodeHref(CHOSEN));
    expect(chosen.params.get('from')).toBe('2026-10-13T02:30:00.000Z');
    expect(chosen.params.get('to')).toBe('2026-11-12T02:30:00.000Z');
    expect(chosen.params.get('units')).toBe('u1,u2');
    expect(chosen.params.has('class')).toBe(false);
  });

  it('tile drills per ruling 16', () => {
    const summary = { basis: 'summary' } as const;
    for (const metric of ['downtime_total', 'stop_count', 'scheduled_availability', 'controllable_availability', 'downtime_in_schedule', 'carry_in_count', 'mean_stop_duration', 'onstream_factor']) {
      expect(tileDrill(metric, ROLLING, summary)).toEqual({ to: stopRecordsHref(ROLLING), label: 'Stop records' });
    }
    expect(tileDrill('downtime_planned', ROLLING, summary)?.to).toBe(stopRecordsHref(ROLLING, { scheduleClass: 'planned' }));
    expect(tileDrill('downtime_unplanned', ROLLING, summary)?.to).toBe(stopRecordsHref(ROLLING, { scheduleClass: 'unplanned' }));
    expect(tileDrill('downtime_external', ROLLING, summary)?.to).toBe(stopRecordsHref(ROLLING, { scheduleClass: 'external' }));
    expect(tileDrill('unknown_time', ROLLING, summary)?.to).toBe(stopRecordsHref(ROLLING, { scheduleClass: 'unknown' }));
    expect(tileDrill('coded_downtime_ratio', ROLLING, summary)).toEqual({ to: stopsToCodeHref(ROLLING), label: 'To code' });
    for (const metric of ['microstop_time', 'downtime_equivalent', 'downtime_maintenance_overrun', 'mtbf']) expect(tileDrill(metric, ROLLING, summary)).toBeNull();
  });

  it('calendar-basis tiles open the stops of the section units; MTBF has no list', () => {
    const calendar = { basis: 'calendar', unitIds: ['u2'] } as const;
    for (const metric of ['calendar_availability', 'downtime_total', 'stop_count']) {
      expect(tileDrill(metric, CHOSEN, calendar)?.to).toBe(stopRecordsHref(CHOSEN, { unitIds: ['u2'] }));
    }
    expect(tileDrill('downtime_unplanned', CHOSEN, calendar)?.to).toBe(stopRecordsHref(CHOSEN, { unitIds: ['u2'], scheduleClass: 'unplanned' }));
    expect(tileDrill('mtbf', CHOSEN, calendar)).toBeNull();
  });
});
