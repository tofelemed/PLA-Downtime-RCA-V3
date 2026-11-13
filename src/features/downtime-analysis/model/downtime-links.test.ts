import { describe, expect, it } from 'vitest';
import { parseFilters } from './downtime-filters';
import { assetStopsHref, crewReasonsHref, lostProductionLink, reasonStopsHref, stopRecordsHref, stopsToCodeHref, tileDrill } from './downtime-links';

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

/** Page 15 rulings 14 and 21: reason and asset rows open their stops in the Event Hub with the units and window. */
describe('causes drill links', () => {
  const UNPLANNED = parseFilters(new URLSearchParams('window=30d&units=u1&class=unplanned&products=p1&approved=1'), NOW);

  it('a reason opens its stops: units and window only', () => {
    const rolling = parts(reasonStopsHref(ROLLING, 'r1'));
    expect(rolling.path).toBe('/events');
    expect(rolling.params.get('kinds')).toBe('downtime');
    expect(rolling.params.get('reasons')).toBe('r1');
    expect(rolling.params.get('units')).toBe('u1');
    expect(rolling.params.get('window')).toBe('30d');
    for (const key of ['class', 'classes', 'products', 'approved', 'coding']) expect(rolling.params.has(key)).toBe(false);
    const chosen = parts(reasonStopsHref(CHOSEN, 'r1'));
    expect(chosen.params.get('from')).toBe('2026-10-13T02:30:00.000Z');
    expect(chosen.params.get('to')).toBe('2026-11-12T02:30:00.000Z');
    expect(chosen.params.has('classes')).toBe(false);
  });

  it('an asset opens its stops, with the schedule class only when one is chosen', () => {
    const unplanned = parts(assetStopsHref(UNPLANNED, 'p1'));
    expect(unplanned.path).toBe('/events');
    expect(unplanned.params.get('assets')).toBe('p1');
    expect(unplanned.params.get('kinds')).toBe('downtime');
    expect(unplanned.params.get('classes')).toBe('unplanned');
    expect(unplanned.params.get('units')).toBe('u1');
    expect(unplanned.params.get('window')).toBe('30d');
    for (const key of ['class', 'products', 'approved']) expect(unplanned.params.has(key)).toBe(false);
    expect(parts(assetStopsHref(ROLLING, 'p1')).params.has('classes')).toBe(false);
  });

  it('a lost production row: none for manual lines, "To code" for Not coded, else the stops of its reason', () => {
    expect(lostProductionLink(ROLLING, { key: 'r1', eventLines: 0 })).toBeNull();
    expect(lostProductionLink(ROLLING, { key: null, eventLines: 0 })).toBeNull();
    expect(lostProductionLink(ROLLING, { key: null, eventLines: 3 })).toBe(stopsToCodeHref(ROLLING));
    expect(lostProductionLink(ROLLING, { key: 'r1', eventLines: 2 })).toBe(reasonStopsHref(ROLLING, 'r1'));
    expect(lostProductionLink(ROLLING, { key: 'r1' })).toBe(reasonStopsHref(ROLLING, 'r1'));
  });

  it('owner 2026-11-13: on a declared plant a row opens the production loss events of its reason (where its tonnes come from); Not coded the uncoded ones', () => {
    const reason = parts(lostProductionLink(ROLLING, { key: 'r1', eventLines: 2 }, { declared: true }) ?? '');
    expect(reason.path).toBe('/events');
    expect(reason.params.get('kinds')).toBe('production_loss');
    expect(reason.params.get('reasons')).toBe('r1');
    const uncoded = parts(lostProductionLink(ROLLING, { key: null, eventLines: 3 }, { declared: true }) ?? '');
    expect(uncoded.params.get('kinds')).toBe('production_loss');
    expect(uncoded.params.get('coding')).toBe('uncoded');
    expect(lostProductionLink(ROLLING, { key: 'r1', eventLines: 0 }, { declared: true })).toBeNull();
    // computed plants keep opening the stops
    expect(lostProductionLink(ROLLING, { key: 'r1', eventLines: 2 }, { declared: false })).toBe(reasonStopsHref(ROLLING, 'r1'));
  });
});

/** Page 16 ruling 13: a crew opens Causes & Pareto › Downtime reasons with that crew in the band, every other filter kept. */
describe('crew drill link', () => {
  it('crewReasonsHref', () => {
    const rolling = parts(crewReasonsHref(ROLLING, 'c3'));
    expect(rolling.path).toBe('/downtime/causes');
    expect(rolling.params.get('analysis')).toBe('reasons');
    expect(rolling.params.get('crews')).toBe('c3');
    expect(rolling.params.get('units')).toBe('u1');
    expect(rolling.params.get('window')).toBe('30d');
    expect(rolling.params.get('products')).toBe('p1');
    expect(rolling.params.get('shifts')).toBe('Day');
    expect(rolling.params.get('micro')).toBe('1');
    expect(rolling.params.get('approved')).toBe('1');
    expect(rolling.params.get('metric')).toBe('frequency');
    expect(rolling.params.has('reasons')).toBe(false);
    const chosen = parts(crewReasonsHref(CHOSEN, 'c1'));
    expect(chosen.params.get('from')).toBe('2026-10-13T02:30:00.000Z');
    expect(chosen.params.get('to')).toBe('2026-11-12T02:30:00.000Z');
    expect(chosen.params.get('class')).toBe('planned');
    expect(chosen.params.get('crews')).toBe('c1');
    expect(chosen.params.get('units')).toBe('u1,u2');
  });
});
