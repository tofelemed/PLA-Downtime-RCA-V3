import type { ProductionEventView } from '@/api/v2/types/events';

/** Fixtures of page 29's screen test: an HDPE-TRAIN-like declared unit and a computed demo unit. */
export interface HubWorld {
  declared: boolean;
  rows: ProductionEventView[];
  openStops: ProductionEventView[];
  toCode: number;
  listFails: boolean;
}

const PERIOD = { periodId: 'p-29', utcStart: '2026-10-29T00:00:00.000Z', utcEnd: '2026-10-30T00:00:00.000Z', localDate: '2026-10-29', shiftName: null };

const base = {
  unitId: 'u1', assetId: null, isOpen: false, sourceKind: 'source', source: 'MQTT', accountingState: 'approved', accountingPeriod: PERIOD,
  states: { physical: 'closed', coding: 'coded', rca: 'none' }, reasonCodeId: 'r1', rowVersion: 1, rcaId: null, incidentId: null, declaredFigures: null,
};

function eventOf(patch: Record<string, unknown>): ProductionEventView {
  return { ...base, ...patch } as unknown as ProductionEventView;
}

const lossDay = (id: string, day: string, figures: { shortfall: number; planned: number; actual: number }) =>
  eventOf({
    id, startTime: `2026-10-${day}T00:00:00.000Z`, endTime: `2026-10-${Number(day) + 1}T00:00:00.000Z`, durationSeconds: 86_400, elapsedSeconds: 86_400,
    classification: { physicalType: 'production_loss', scheduleClass: 'external' }, reasonCodeId: 'r2',
    declaredFigures: { ...figures, uom: 't', measurementQuality: 'GOOD', sourceStatus: 'CONFIRMED', plan: null, piSource: null },
  });

const stop = (id: string, start: string, patch: Record<string, unknown> = {}) =>
  eventOf({ id, startTime: start, endTime: start, durationSeconds: 720, elapsedSeconds: 720, classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, ...patch });

export const DECLARED_ROWS: ProductionEventView[] = [
  lossDay('p30', '30', { shortfall: 25, planned: 240, actual: 215 }),
  lossDay('p29', '29', { shortfall: 32, planned: 240, actual: 208 }),
  stop('s1', '2026-10-29T09:30:00.000Z', { assetId: 'a1' }),
  stop('s2', '2026-10-29T08:00:00.000Z', { states: { physical: 'closed', coding: 'uncoded', rca: 'none' }, reasonCodeId: null, accountingState: 'draft', accountingPeriod: null }),
  stop('s3', '2026-10-28T15:48:00.000Z'),
  stop('s4', '2026-10-28T10:00:00.000Z'),
  stop('s5', '2026-10-27T10:00:00.000Z'),
];

const openStop = (id: string, coded: boolean) =>
  eventOf({
    id, startTime: '2026-11-12T07:27:00.000Z', endTime: null, isOpen: true, durationSeconds: null, elapsedSeconds: 125_880, accountingState: 'draft', accountingPeriod: null,
    classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, states: { physical: 'open', coding: coded ? 'coded' : 'uncoded', rca: 'none' }, reasonCodeId: coded ? 'r1' : null,
  });

export const OPEN_STOPS: ProductionEventView[] = [openStop('o1', false), openStop('o2', true)];

export const COMPUTED_ROWS: ProductionEventView[] = [
  ...OPEN_STOPS,
  eventOf({ id: 'sd1', startTime: '2026-11-11T10:00:00.000Z', endTime: '2026-11-11T11:00:00.000Z', durationSeconds: 3600, elapsedSeconds: 3600, classification: { physicalType: 'slowdown', scheduleClass: 'unplanned' } }),
  eventOf({ id: 'q1', startTime: '2026-11-11T09:00:00.000Z', endTime: '2026-11-11T09:30:00.000Z', durationSeconds: 1800, elapsedSeconds: 1800, classification: { physicalType: 'quality_loss', scheduleClass: 'unplanned' } }),
  eventOf({
    id: 'po1', startTime: '2026-11-11T08:00:00.000Z', endTime: '2026-11-11T09:00:00.000Z', durationSeconds: 3600, elapsedSeconds: 3600, reasonCodeId: null,
    classification: { physicalType: 'production_output', scheduleClass: 'unknown' }, states: { physical: 'closed', coding: 'reviewed', rca: 'none' },
  }),
];

export const REASONS: Readonly<Record<string, string>> = { r1: 'ELEC-TRIP · Electrical trip', r2: 'FEED-STARVED · No upstream feed' };

/** The downtime report of the window: 7 d 16 h, provisional, 80 % of the periods calculated. */
export const DOWNTIME_REPORT = {
  data: { total: '664000', calculationRunIds: ['run-1', 'run-2'] },
  isProvisional: true,
  coverage: { ratio: 0.8 },
  dataQuality: { missingCount: 3 },
};

/** The production-events page the fake server answers for a request URL. */
export function listBody(url: URL, world: HubWorld): { status: number; body: unknown } {
  const page = (items: readonly ProductionEventView[]) => ({ status: 200, body: { items, nextCursor: null, asOf: '2026-11-13T08:00:00.000Z', scope: { tenantId: 'tenant-a' } } });
  if (url.searchParams.get('isOpen') === 'true' && url.searchParams.get('physicalStates') === 'open') return page(world.openStops);
  if (url.searchParams.get('limit') === '100' && url.searchParams.get('codingStates') === 'uncoded') {
    return page(Array.from({ length: world.toCode }, (_, i) => ({ ...DECLARED_ROWS[1], id: `tc${i}` })));
  }
  if (world.listFails) return { status: 500, body: { code: 'INTERNAL', message: 'failed', correlationId: 'c', retryable: true } };
  return page(world.rows);
}
