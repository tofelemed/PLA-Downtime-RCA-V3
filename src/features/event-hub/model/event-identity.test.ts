import { describe, expect, it } from 'vitest';
import type { ProductionEventView } from '@/api/v2/types/events';
import { formatShortDate, formatShortDateTime, formatTime } from '@/lib/dates';
import { eventIdentity } from './event-identity';

const zone = { timeZone: 'UTC' };
const outside = (iso: string | null | undefined) => (iso ?? '').slice(0, 4) !== '2026';
const format = {
  unitName: () => 'HDPE Extruder 1',
  assetName: (id: string) => (id === 'a1' ? 'Main drive and gearbox' : ''),
  shortDateTime: (iso: string | null | undefined) => formatShortDateTime(iso, zone, outside(iso)),
  shortDay: (iso: string | null | undefined) => formatShortDate((iso ?? '').slice(0, 10), {}, outside(iso)),
  shortSpan: (start: string, end: string) =>
    start.slice(0, 10) === end.slice(0, 10) ? `${formatShortDateTime(start, zone, outside(start))}–${formatTime(end, zone)}` : `${formatShortDateTime(start, zone, outside(start))} – ${formatShortDateTime(end, zone, outside(end))}`,
};
const event = (patch: Partial<ProductionEventView> = {}) =>
  ({ unitId: 'u1', assetId: 'a1', startTime: '2026-10-17T08:00:00.000Z', endTime: '2026-10-17T09:00:00.000Z', isOpen: false, classification: { physicalType: 'downtime' }, ...patch }) as ProductionEventView;

describe('eventIdentity (page 30 ruling 2)', () => {
  it('a closed stop', () => {
    expect(eventIdentity(event(), format)).toEqual({ field: 'Stop · 17 Oct 08:00–09:00', facts: ['HDPE Extruder 1', 'Main drive and gearbox'], open: false, title: 'Stop · 17 Oct 08:00' });
  });

  it('an open stop reads "since"', () => {
    expect(eventIdentity(event({ isOpen: true, endTime: null, startTime: '2026-11-12T06:50:00.000Z' }), format).field).toBe('Stop · since 12 Nov 06:50');
  });

  it('a production loss day reads its day', () => {
    const day = eventIdentity(event({ classification: { physicalType: 'production_loss' } as ProductionEventView['classification'], startTime: '2026-10-30T00:00:00.000Z', endTime: '2026-10-31T00:00:00.000Z' }), format);
    expect(day.field).toBe('Production loss · 30 Oct');
    expect(day.title).toBe('Production loss · 30 Oct');
  });

  it('no asset, a cross-day span and a year outside the plant year', () => {
    expect(eventIdentity(event({ assetId: null }), format).facts[1]).toBe('No asset recorded');
    expect(eventIdentity(event({ endTime: '2026-10-18T01:00:00.000Z' }), format).field).toBe('Stop · 17 Oct 08:00 – 18 Oct 01:00');
    expect(eventIdentity(event({ startTime: '2025-12-31T22:00:00.000Z', endTime: '2025-12-31T23:00:00.000Z' }), format).field).toBe('Stop · 31 Dec 2025 22:00–23:00');
  });
});
