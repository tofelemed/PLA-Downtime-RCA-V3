import type { RcaKnowledgeView, SharedLessonView } from '@/api/v2/types/rca-knowledge';

/**
 * Pages 24 and 25 test world: HDPE-TRAIN's one knowledge entry as the before captures show it (title, root cause, record
 * quality 90 / 100, published, HDPE Extruder 1, Main drive and gearbox, helpful 1, closed 18 Oct 2026, not verified),
 * plus illustrative entries for the other lesson statuses and a draft written before lesson statuses existed. Times are
 * UTC instants that fall on 18 Oct 2026 both in UTC and in Asia/Tehran (+03:30).
 */
export const HDPE_TITLE = 'Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)';

const QUALITY_PARTS = [
  { factor: 'rootCause', points: 30, max: 30 },
  { factor: 'problem', points: 15, max: 15 },
  { factor: 'recommendations', points: 10, max: 10 },
  { factor: 'actions', points: 10, max: 10 },
  { factor: 'effective', points: 0, max: 10 },
  { factor: 'scope', points: 10, max: 10 },
  { factor: 'sourceCase', points: 5, max: 5 },
  { factor: 'feedback', points: 10, max: 10 },
];

export const HDPE_ENTRY: RcaKnowledgeView = {
  id: 'k1', rowVersion: 3, title: HDPE_TITLE, description: null,
  problemStatement: 'Extruder stopped from 08:00 to 09:00, losing 28 t of capability during Grade A production.',
  rootCause: 'The inspection process failed to detect progressive lubrication contamination', rootCauseCategory: null, category: null,
  unitId: 'u1', unitName: 'HDPE Extruder 1', assetId: 'a1', assetName: 'Main drive and gearbox',
  rcaId: 'c1', caseTitle: HDPE_TITLE, caseStatus: 'Closed', caseEffectiveness: null, lessonStatus: 'unverified',
  failureMode: 'gearbox_functional_failure', shareScope: 'organization', sharedAt: '2026-10-18T07:00:00Z',
  recommendations: ['Restore gearbox function: replace the damaged pinion and the contaminated oil', 'Revise gearbox contamination detection and response'],
  actionsSummary: { recommendations: 2, actions: 2, done: 2, cancelled: 0 },
  helpfulCount: 1, notHelpfulCount: 0, myVote: null, isPublished: true, publishedAt: '2026-10-18T06:45:00Z', publishedBy: 'u-reza',
  author: 'u-maryam', closedAt: '2026-10-18T05:30:00Z', createdAt: '2026-10-18T05:30:00Z', updatedAt: '2026-10-18T07:00:00Z',
  qualityScore: 90, quality: QUALITY_PARTS,
};

/** An entry of the demo world in another lesson status (illustrative). */
export function entryWith(id: string, patch: Partial<RcaKnowledgeView>): RcaKnowledgeView {
  return { ...HDPE_ENTRY, id, title: `Entry ${id}`, ...patch };
}

export const VERIFIED_ENTRY = entryWith('k2', { title: 'Seal flush restored on pump P-101', lessonStatus: 'verified_practice', caseEffectiveness: 'effective', qualityScore: 100 });
export const CAUTION_ENTRY = entryWith('k3', { title: 'Coupling shim trial', lessonStatus: 'caution', caseEffectiveness: 'not_effective', qualityScore: 70 });
export const DRAFT_ENTRY = entryWith('k4', { title: 'Old draft entry', lessonStatus: null, isPublished: false, publishedAt: null, publishedBy: null, shareScope: 'tenant', sharedAt: null });

export const UNITS = [
  { id: 'u1', code: 'EXT1', name: 'HDPE Extruder 1', siteId: null },
  { id: 'u2', code: 'RX1', name: 'HDPE Reactor', siteId: null },
];

export const ASSETS = [
  { id: 'a1', code: 'EXT1-MD', name: 'Main drive and gearbox', unitId: 'u1', retiredAt: null },
  { id: 'a2', code: 'RX1-AG', name: 'Reactor agitator', unitId: 'u2', retiredAt: null },
];

export const REASON_CODES = [
  { id: 'r1', library: 'reason-codes', code: 'GBX', name: 'Gearbox trip', description: null, parentId: null, path: 'r1', level: 1, version: 1, rowVersion: 1, effectiveFrom: null, effectiveTo: null },
];

export const SHARED_LESSON: SharedLessonView = {
  id: 's1', sourcePlant: 'Plant B', title: 'Seal material trial failed', problemStatement: 'Seal leaks within a week', rootCause: 'Wrong elastomer',
  recommendations: ['Use FFKM'], failureMode: 'seal_leak', equipmentCategory: 'Centrifugal pump', lessonStatus: 'caution', sharedAt: '2026-10-10T08:00:00Z',
};

export const MEMBERS = [
  { id: 'u-maryam', name: 'Maryam' },
  { id: 'u-reza', name: 'Reza' },
];

export const listOf = (items: unknown[], nextCursor: string | null = null) => ({ items, nextCursor, asOf: '2026-11-13T00:00:00Z', scope: { tenantId: 'tenant-a' } });

export const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** The reference reads every knowledge screen makes (units, assets, reason codes); null for any other path. */
export function referenceReply(pathname: string): Response | null {
  if (pathname === '/api/v2/units') return jsonResponse(200, listOf(UNITS));
  if (pathname === '/api/v2/assets') return jsonResponse(200, listOf(ASSETS));
  if (pathname === '/api/v2/reason-codes') return jsonResponse(200, listOf(REASON_CODES));
  return null;
}
