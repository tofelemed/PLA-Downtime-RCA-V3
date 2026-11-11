import { describe, expect, it } from 'vitest';
import { parseScope } from './analytics-scope';
import { dispositionsLink, lossEventsLink, reconciliationLink } from './links';
import { seriesDrills } from './trend-drills';

const SCOPE = parseScope(new URLSearchParams('from=2026-10-17T02:30:00.000Z&to=2026-10-24T02:30:00.000Z&units=u1'), 0);

describe('trend chart drills (page 4 ruling 8)', () => {
  it('OEE parts: Availability and Performance open their loss events, Quality the dispositions, OEE nothing', () => {
    const items = seriesDrills(SCOPE, ['oee', 'availability', 'performance', 'quality']);
    expect(items.map((item) => item.label)).toEqual(['Availability', 'Performance', 'Quality']);
    expect(items[0].to).toEqual(lossEventsLink(SCOPE, { eventOee: 'availability' }));
    expect(items[1].to).toEqual(lossEventsLink(SCOPE, { eventOee: 'performance' }));
    expect(items[2].to).toEqual(dispositionsLink(SCOPE));
  });

  it('reconciled parts lead where their operational part does, under the same names', () => {
    const items = seriesDrills(SCOPE, ['reconciled_oee', 'reconciled_availability', 'reconciled_performance', 'reconciled_quality']);
    expect(items.map((item) => [item.key, item.label])).toEqual([
      ['reconciled_availability', 'Availability'],
      ['reconciled_performance', 'Performance'],
      ['reconciled_quality', 'Quality'],
    ]);
    expect(items[2].to).toEqual(dispositionsLink(SCOPE));
  });

  it('unaccounted bars: Unaccounted and Over-accounted open reconciliation, Overproduction nothing', () => {
    const items = seriesDrills(SCOPE, ['unaccounted', 'overAccounted', 'overproduction']);
    expect(items.map((item) => [item.label, item.to])).toEqual([
      ['Unaccounted', reconciliationLink(SCOPE)],
      ['Over-accounted', reconciliationLink(SCOPE)],
    ]);
  });
});
