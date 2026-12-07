import type { EventAttributedLossesView, EventCodingView, EventReviewItemView, EventRevisionView, ProductionEventHistoryView, ProductionEventView } from '@/api/v2/types/events';

/** Fixtures of page 30's screen test (UTC plant clock): HDPE-TRAIN's gearbox stop and the variants the rulings name. */
const PERIOD = { periodId: 'p-17a', utcStart: '2026-10-17T06:00:00.000Z', utcEnd: '2026-10-17T14:00:00.000Z', localDate: '2026-10-17', shiftName: 'A' };

export const GEARBOX = {
  id: 'e1', unitId: 'u1', assetId: 'a1', startTime: '2026-10-17T08:00:00.000Z', endTime: '2026-10-17T09:00:00.000Z', isOpen: false,
  durationSeconds: 3600, elapsedSeconds: 3600, asOf: '2026-11-13T08:00:00.000Z', sourceKind: 'derived', source: 'State engine',
  sourceOwnedFields: ['startTime', 'endTime', 'durationSeconds', 'assetId'], overriddenFields: ['assetId'],
  classification: { physicalType: 'downtime', scheduleClass: 'unplanned', oeeComponent: 'availability', impactMode: 'full_stop', impactFraction: null },
  states: { physical: 'closed', coding: 'coded', rca: 'completed' }, rcaId: 'rca-1', reasonCodeId: 'r-gear', eventType: 'ProductionLoss', severity: null,
  failure: { severity: 'critical', failureMode: null, maintainableItem: null, failureMechanism: null, failureCause: null, detectionMethod: null },
  verification: { verifiedBy: 'u-shirin', verifiedAt: '2026-10-18T16:42:00.000Z', validatedBy: 'u-farid', validatedAt: '2026-10-18T16:43:00.000Z' },
  description: 'Gearbox trip on the main drive', codingNote: null, accountingState: 'approved', accountingPeriod: PERIOD, supersededByEventId: null, rowVersion: 6,
} as unknown as ProductionEventView;

export const DEMO_STOP = {
  ...GEARBOX, id: 'e2', sourceKind: 'manual', source: null, sourceOwnedFields: [], overriddenFields: [], rcaId: 'rca-2', assetId: null,
  states: { physical: 'closed', coding: 'coded', rca: 'linked' }, verification: { verifiedBy: null, verifiedAt: null, validatedBy: null, validatedAt: null },
  failure: null, accountingState: 'in_review',
} as unknown as ProductionEventView;

export const LOSS_DAY = {
  ...GEARBOX, id: 'e3', startTime: '2026-10-30T00:00:00.000Z', endTime: '2026-10-31T00:00:00.000Z', durationSeconds: 86_400, assetId: null, rcaId: null,
  classification: { physicalType: 'production_loss', scheduleClass: 'external', oeeComponent: 'none', impactMode: 'none', impactFraction: null },
  states: { physical: 'closed', coding: 'coded', rca: 'none' }, verification: undefined, failure: null, sourceOwnedFields: [],
  declaredFigures: { planned: 240, actual: 215, shortfall: 25, uom: 't', measurementQuality: 'GOOD', sourceStatus: null, plan: null, piSource: null },
} as unknown as ProductionEventView;

export const OPEN_STOP = {
  ...GEARBOX, id: 'e4', startTime: '2026-11-12T06:50:00.000Z', endTime: null, isOpen: true, durationSeconds: null, elapsedSeconds: 128_100,
  states: { physical: 'open', coding: 'uncoded', rca: 'none' }, reasonCodeId: null, rcaId: null,
} as unknown as ProductionEventView;

export const SUPERSEDED = { ...GEARBOX, id: 'e5', supersededByEventId: 'e9', states: { physical: 'superseded', coding: 'coded', rca: 'none' }, rcaId: null } as unknown as ProductionEventView;

const facts = (extra: Record<string, unknown>) => ({ unitId: 'u1', startTime: GEARBOX.startTime, endTime: GEARBOX.endTime, apmType: null, breachDuration: null, catalystFamily: null, ...extra });

const revision = (number: number, patch: Partial<EventRevisionView>): EventRevisionView =>
  ({ id: `r${number}`, revision: number, kind: 'source', changeReason: null, actorId: null, actorKind: 'connector', actorSource: null, sourceRevision: null, createdAt: `2026-10-17T08:0${number}:00.000Z`, effectiveFacts: {}, sourceFacts: null, ...patch }) as EventRevisionView;

export const REVISIONS: EventRevisionView[] = [
  revision(1, { sourceFacts: facts({ assetId: 'a2', reasonCodeId: 'r-trip' }), effectiveFacts: facts({ assetId: 'a2', reasonCodeId: 'r-trip' }) }),
  ...[2, 3, 4, 5].map((n) => revision(n, { effectiveFacts: facts({ assetId: 'a2', reasonCodeId: 'r-trip' }) })),
  revision(6, { kind: 'user', actorKind: 'user', actorId: 'u-omid', effectiveFacts: facts({ assetId: 'a1', reasonCodeId: 'r-gear' }) }),
];

export const OPEN_ITEM: EventReviewItemView = { id: 'ri1', eventId: 'e1', kind: 'source_reason_changed', field: 'reasonCodeId', state: 'open', resolvedBy: null, resolvedAt: null, createdAt: '2026-10-18T16:40:00.000Z' } as EventReviewItemView;

const codingEntry = (revision: number, patch: Partial<EventCodingView>): EventCodingView =>
  ({
    id: `c${revision}`, revision, reasonCodeId: 'r-gear', impactCodeId: null, scheduleClass: 'unplanned', oeeComponent: 'availability', impactMode: 'full_stop',
    impactFraction: null, comment: null, isOverride: false, reason: null, authorId: null, authorSource: null, createdAt: '2026-10-17T08:00:00.000Z', ...patch,
  }) as EventCodingView;

/**
 * The gearbox stop's coding history as HDPE-TRAIN holds it (fix round 30.1): the State engine's baseline without a reason,
 * Omid's coding, then two entries that only linked and closed the investigation (Farid, Maryam 18 Oct 18:11).
 */
export const CODING: EventCodingView[] = [
  codingEntry(1, { reasonCodeId: null, reason: 'baseline', authorSource: 'State engine' }),
  codingEntry(2, { authorId: 'u-omid', isOverride: true, createdAt: '2026-10-17T08:20:00.000Z' }),
  codingEntry(3, { authorId: 'u-farid', reason: 'RCA case linked', createdAt: '2026-10-18T17:50:00.000Z' }),
  codingEntry(4, { authorId: 'u-maryam', reason: 'RCA case closed', createdAt: '2026-10-18T18:11:00.000Z' }),
];

export const history = (reviewItems: EventReviewItemView[] = [], revisions: EventRevisionView[] = REVISIONS): ProductionEventHistoryView =>
  ({
    revisions,
    coding: CODING,
    reviewItems,
    relations: [],
  }) as unknown as ProductionEventHistoryView;

export const LOSSES: EventAttributedLossesView = {
  eventId: 'e1', valuationView: 'contribution_margin', truncated: false, asOf: '2026-11-13T08:00:00.000Z',
  items: [
    {
      ...PERIOD, unitId: 'u1', planId: 'plan-1', planVersionId: 'pv-1', revisionId: 'rev-3', revision: 3, lifecycle: 'approved', status: 'approved',
      quantities: [{ kind: 'availability', uom: 't', quantity: '28', lines: 1 }],
      values: [{ currency: 'USD', amount: '4200', valuedLines: 1, unvaluedLines: 0, provisionalLines: 0, status: 'valued', fxProvisional: false, zeroReason: null }],
    },
  ],
};

export const STATEMENT = {
  planned: '240', actual: '208', shortfall: '32', availability: '23', performance: '11', quality: '6', transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '40', recovery: '8', recoveryVerified: true, netAccounted: '32', toleranceAdjustment: '0', unaccounted: '0', uom: 't', revisionState: 'approved',
};

export const PERIODS = [{ ...PERIOD, unitId: 'u1', planId: 'plan-1', workflowState: 'approved', isExcluded: false }];

export const USERS: Readonly<Record<string, string>> = { 'u-omid': 'Omid', 'u-shirin': 'Shirin', 'u-farid': 'Farid', 'u-maryam': 'Maryam' };
export const ASSETS: Readonly<Record<string, string>> = { a1: 'Main drive and gearbox', a2: 'Extruder screw' };
export const REASONS: Readonly<Record<string, string>> = { 'r-gear': 'MECH-GEARBOX · Gearbox failure', 'r-trip': 'ELEC-TRIP · Electrical trip' };
