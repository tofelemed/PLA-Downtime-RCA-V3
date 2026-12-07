/**
 * Page 14 test world: HDPE-TRAIN's first ten stop rows of the Phase 0 baseline (admin, Last 30 days, 11 Oct 12:53 –
 * 10 Nov 12:53 plant time) and, when asked, one ongoing uncoded stop on EXT-Line2 (illustrative, as the sample's
 * `&ongoing=1`). Times are UTC; the plant is Asia/Tehran (+03:30).
 */
import { plantClockReply } from '@/test/plant-clock-view';

export const FROM = '2026-10-11T09:23:00.000Z';
export const TO = '2026-11-10T09:23:00.000Z';
export const WINDOW = `from=${FROM}&to=${TO}&window=Chosen%20dates`;

export const REASONS: Readonly<Record<string, string>> = {
  elec: 'ELEC-TRIP · Electrical trip',
  feed: 'FEED-STARVED · No upstream feed',
  gear: 'MECH-GEARBOX · Gearbox failure',
  grade: 'GRADE-CHANGE · Grade change',
  quality: 'QUALITY-DOWNGRADE · Quality downgrade',
  drive: 'DRIVE-TRAIN · Drive train',
};

export interface StopsWorld {
  /** the ongoing EXT-Line2 stop is listed first */
  ongoing: boolean;
  empty: boolean;
}

interface StopSpec {
  id: string;
  start: string;
  minutes: number;
  scheduleClass: string;
  reason: string | null;
  source?: string;
  assetId?: string | null;
}

const PERIOD = { periodId: 'p-29', utcStart: '2026-10-29T02:30:00.000Z', utcEnd: '2026-10-30T02:30:00.000Z' };

function stop({ id, start, minutes, scheduleClass, reason, source = 'PI', assetId = null }: StopSpec) {
  const seconds = minutes * 60;
  return {
    id, unitId: 'u1', assetId, startTime: start, endTime: new Date(Date.parse(start) + seconds * 1000).toISOString(), isOpen: false,
    durationSeconds: seconds, elapsedSeconds: seconds, asOf: TO, sourceKind: 'source', source, reasonCodeId: reason, rowVersion: 1,
    accountingState: 'approved', accountingPeriod: PERIOD, incidentId: id === 's-1932' ? 'incident-1' : null, rcaId: null,
    classification: { physicalType: 'downtime', scheduleClass }, states: { physical: 'closed', coding: reason ? 'coded' : 'uncoded', rca: 'none' },
  };
}

const MQTT = { source: 'MQTT', assetId: 'a1' };

export const STOPS = [
  stop({ id: 's-0930', start: '2026-10-29T06:00:00.000Z', minutes: 12, scheduleClass: 'unplanned', reason: 'elec', ...MQTT }),
  stop({ id: 's-0800', start: '2026-10-29T04:30:00.000Z', minutes: 30, scheduleClass: 'external', reason: 'feed', ...MQTT }),
  stop({ id: 's-0612', start: '2026-10-29T02:42:00.000Z', minutes: 35, scheduleClass: 'unplanned', reason: 'gear', ...MQTT }),
  stop({ id: 's-0600', start: '2026-10-29T02:30:00.000Z', minutes: 20, scheduleClass: 'planned', reason: 'grade', ...MQTT }),
  stop({ id: 's-1932', start: '2026-10-28T16:02:00.000Z', minutes: 4, scheduleClass: 'unplanned', reason: 'gear' }),
  stop({ id: 's-1927', start: '2026-10-28T15:57:00.000Z', minutes: 4, scheduleClass: 'unknown', reason: 'quality' }),
  stop({ id: 's-1923', start: '2026-10-28T15:53:00.000Z', minutes: 3, scheduleClass: 'unknown', reason: 'drive' }),
  stop({ id: 's-1918', start: '2026-10-28T15:48:00.000Z', minutes: 4, scheduleClass: 'unknown', reason: null }),
  stop({ id: 's-1911', start: '2026-10-28T15:41:00.000Z', minutes: 6, scheduleClass: 'planned', reason: 'grade' }),
  stop({ id: 's-1908', start: '2026-10-28T15:38:00.000Z', minutes: 2, scheduleClass: 'unplanned', reason: 'elec' }),
];

/** Ongoing since 10 Nov 11:33 plant time, 1 h 20 min elapsed at the window's end (illustrative). */
export const ONGOING = {
  ...stop({ id: 's-ongoing', start: '2026-11-10T08:03:00.000Z', minutes: 80, scheduleClass: 'unplanned', reason: null, source: 'MQTT' }),
  unitId: 'u2', endTime: null, isOpen: true, durationSeconds: null, elapsedSeconds: 4800, accountingState: 'draft', accountingPeriod: null,
  states: { physical: 'open', coding: 'uncoded', rca: 'none' },
};

const page = (items: unknown[]) => ({ items, nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });

/** Every list the page reads: the stops, the default site (production day from 06:00), the asset directory, one product. */
export function listBody(url: URL, world: StopsWorld) {
  if (url.pathname.endsWith('/production-events')) return page(world.empty ? [] : world.ongoing ? [ONGOING, ...STOPS] : STOPS);
  if (url.pathname.endsWith('/sites')) return page([{ id: 's1', name: 'HDPE plant', code: 'HDPE', isDefault: true, operationalDayStart: '06:00:00', timezone: 'Asia/Tehran' }]);
  // the server plant clock (06:00 Tehran day start) and its production-day ranges (Task 1.8b)
  const clock = plantClockReply(url);
  if (clock) return clock;
  if (url.pathname.endsWith('/assets')) return page([{ id: 'a1', name: 'Main drive and gearbox', code: 'MDG', unitId: 'u1', status: 'active' }]);
  if (url.pathname.endsWith('/products')) return page([{ id: 'p1', code: 'HD1', name: 'Film grade' }]);
  return page([]);
}
