import type { RcaKnowledgeSimilarView } from '@/api/v2/types/rca-knowledge';
import type { EventEvidencePackageView, RcaCaseSummaryView } from '@/api/v2/types/rca';

/**
 * The page 20 world (Asia/Tehran, UTC+03:30): a stop on HDPE Extruder 1 · EXT1-Main from 17 Oct 08:00 to 10:45 plant
 * time, a production-loss event of 29 Oct with no asset and no reason, the existing investigations, one similar entry.
 */
export const NOW = '2026-11-13T08:00:00Z';

const EVENT: EventEvidencePackageView['event'] = {
  id: 'e1',
  rowVersion: 3,
  unitId: 'u-1',
  assetId: 'a1',
  occurrenceId: null,
  eventType: null,
  physicalType: 'downtime',
  scheduleClass: 'unplanned',
  physicalState: 'closed',
  start: '2026-10-17T04:30:00Z',
  end: '2026-10-17T07:15:00Z',
  durationSeconds: 9900,
  workOrderId: null,
};

const revision = (n: number) => ({ revision: n, kind: 'coding', actorKind: 'user', sourceRevision: null, createdAt: '2026-10-17T08:00:00Z' });

export const STOP_EVIDENCE: EventEvidencePackageView = {
  kind: 'event',
  builtAt: NOW,
  event: EVENT,
  revisions: [revision(1), revision(2), revision(3)],
  trendWindow: { from: '2026-10-17T03:30:00Z', to: '2026-10-17T08:15:00Z', signalIds: Array.from({ length: 12 }, (_, i) => `s${i + 1}`) },
  causeCodes: { reasonCode: { id: 'r1', code: 'MECH-GEARBOX', name: 'Gearbox failure', versionId: null }, impactCode: null, failureMode: null },
  recurrence: { windowDays: 90, sameAsset: 2, sameReason: 3 },
  approvedImpact: { lines: 0, quantities: [], values: [], basis: 'No approved line of this cause.' },
};

export const LOSS_EVIDENCE: EventEvidencePackageView = {
  ...STOP_EVIDENCE,
  event: { ...EVENT, physicalType: 'production_loss', assetId: null, start: '2026-10-28T20:30:00Z', end: '2026-10-29T20:30:00Z', durationSeconds: 86_400 },
  causeCodes: { reasonCode: null, impactCode: null, failureMode: null },
  recurrence: { windowDays: 90, sameAsset: null, sameReason: null },
};

export const ONGOING_EVIDENCE: EventEvidencePackageView = {
  ...STOP_EVIDENCE,
  event: { ...EVENT, physicalState: 'open', start: '2026-11-12T03:57:00Z', end: null, durationSeconds: null },
};

export const UNITS = [{ id: 'u-1', name: 'HDPE Extruder 1' }];
export const ASSETS = [{ id: 'a1', name: 'EXT1-Main', retiredAt: null }];

const summary = (id: string, title: string, status: string, priority: string | null): RcaCaseSummaryView => ({
  id,
  title,
  status,
  priority,
  unitId: 'u-1',
  assetId: 'a1',
  teamLeadId: null,
  targetCloseDate: null,
  actualCloseDate: null,
  createdAt: '2026-10-24T00:00:00Z',
  updatedAt: '2026-10-24T00:00:00Z',
  rowVersion: 1,
});

export const OPEN_CASE = summary('c-open', 'Pelletiser cutter vibration', 'Draft', null);
export const CLOSED_CASE = summary('c-closed', 'Extruder1 gearbox trip', 'Closed', 'High');

export const SIMILAR: RcaKnowledgeSimilarView = {
  id: 'k1',
  rowVersion: 1,
  title: 'Gear pump bearing failure, Line 2',
  description: null,
  problemStatement: null,
  rootCause: 'Bearing lubrication',
  rootCauseCategory: null,
  category: null,
  unitId: 'u-1',
  unitName: 'HDPE Extruder 1',
  assetId: 'a1',
  assetName: 'EXT1-Main',
  rcaId: 'c-old',
  caseTitle: 'Gear pump bearing failure, Line 2',
  caseStatus: 'Closed',
  caseEffectiveness: 'effective',
  lessonStatus: 'verified_practice',
  failureMode: 'Bearing seizure',
  shareScope: 'tenant',
  sharedAt: null,
  recommendations: [],
  actionsSummary: { recommendations: 1, actions: 1, done: 1, cancelled: 0 },
  helpfulCount: 0,
  notHelpfulCount: 0,
  myVote: null,
  isPublished: true,
  publishedAt: '2026-09-01T00:00:00Z',
  publishedBy: 'u-9',
  author: 'u-9',
  closedAt: '2026-09-01T00:00:00Z',
  createdAt: '2026-09-01T00:00:00Z',
  updatedAt: '2026-09-01T00:00:00Z',
  qualityScore: 80,
  quality: [],
  matchedOn: ['asset', 'reason'],
  relevance: 5,
};
