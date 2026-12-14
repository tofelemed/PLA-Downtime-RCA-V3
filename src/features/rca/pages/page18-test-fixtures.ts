/**
 * Page 18 test world: HDPE-TRAIN's two investigations and their counts (before captures, 13 Nov 2026); the Closure
 * review row, the actions and the recommendations are illustrative, as in the sample. Times are UTC; the plant is
 * Asia/Tehran (+03:30) and today is 13 Nov 2026.
 */
export const NOW = '2026-11-13T08:00:00.000Z';

export const CLOSED_ID = 'c-gearbox';
export const DRAFT_ID = 'c-cutter';
export const REVIEW_ID = 'c-screen';
export const CAUSE_ID = '22222222-2222-4222-8222-222222222222';

export const page = (items: readonly unknown[]) => ({ items, nextCursor: null, asOf: NOW, scope: { tenantId: 'tenant-a' } });

const caseRow = (row: Record<string, unknown>) => ({
  unitId: 'u1', assetId: null, teamLeadId: null, targetCloseDate: null, actualCloseDate: null, rowVersion: 1, trigger: null,
  actions: { total: 0, done: 0, overdue: 0 }, ...row, updatedAt: row.createdAt,
});

export const CASES = [
  caseRow({
    id: CLOSED_ID, title: 'Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)', status: 'Closed', priority: 'High', teamLeadId: 'farid',
    targetCloseDate: '2026-11-30', createdAt: '2026-10-18T06:00:00.000Z', trigger: { eventId: 'e7', startTime: '2026-10-17T04:30:00.000Z', unitId: 'u1' },
    actions: { total: 2, done: 2, overdue: 0 },
  }),
  caseRow({ id: DRAFT_ID, title: 'Pelletiser cutter vibration 2026-10-24 (UI review test case)', status: 'Draft', priority: null, createdAt: '2026-10-24T08:00:00.000Z' }),
  caseRow({
    id: REVIEW_ID, title: 'Screen changer pressure spikes', status: 'Closure Review', priority: 'Low', teamLeadId: 'farid', targetCloseDate: '2025-12-20',
    createdAt: '2025-12-02T08:00:00.000Z', trigger: { eventId: 'e9', startTime: '2025-11-30T05:30:00.000Z', unitId: 'u1' }, actions: { total: 3, done: 1, overdue: 1 },
  }),
];

export const SUMMARY = {
  total: 2, open: 1, overdue: 0, critical: 0, overdueActions: 0, effectivenessPending: 0,
  byStatus: [{ status: 'Closed', count: 1 }, { status: 'Draft', count: 1 }, { status: 'Closure Review', count: 1 }], asOf: NOW,
};

const REVIEW_CASE = { id: REVIEW_ID, title: 'Screen changer pressure spikes', status: 'Closure Review', unitId: 'u1' };

const action = (row: Record<string, unknown>) => ({
  rcaId: REVIEW_ID, description: null, actionType: null, evidenceExpected: '', completionEvidenceRef: null, completionAttachments: [], hasEvidence: false,
  completedAt: null, completionVerifiedBy: null, verificationWindowStart: null, verificationWindowEnd: null, verificationMethod: null, verifierId: null,
  verificationWindowLocked: false, baseline: null, postAction: null, verificationStatus: 'not_planned', verdict: null, claimedAvoidedLoss: null,
  cancelReason: null, cancelledBy: null, cancelledAt: null, recommendationId: null, linkedTask: null, taskCompletedAt: null,
  createdAt: '2026-11-07T08:00:00.000Z', rowVersion: 1, case: REVIEW_CASE, ...row,
});

export const ACTIONS = [
  action({ id: 'a1', title: 'Replace screen changer seals with the high-temperature grade', ownerId: 'leila', dueDate: '2026-11-10', status: 'in_progress' }),
  action({ id: 'a2', title: 'Add a pressure trend alarm at 180 bar', ownerId: 'farid', dueDate: '2026-11-20', status: 'open' }),
];

const recommendation = (row: Record<string, unknown>) => ({
  occurrenceId: null, unitId: 'u1', source: { kind: 'policy', id: 'p', version: 1 }, firedOn: 'event', provisional: false, outcome: 'recommended',
  state: 'open', rcaId: null, detail: {}, confirmedAt: null, resolvedAt: null, ...row,
});

export const DURATION_REC = recommendation({
  id: 'r1', eventId: 'e1', trigger: 'duration', provisional: true, detail: { seconds: 20400, thresholdSeconds: 7200 }, firedAt: '2026-11-12T05:57:00.000Z',
  event: { reasonCodeId: 'rc1', reasonName: 'Gearbox failure', assetId: 'a1', assetName: 'EXT1-Main', startTime: '2026-11-12T03:57:00.000Z' },
});

export const REEVALUATE_REC = recommendation({
  id: 'r2', eventId: 'e2', trigger: 'reevaluate', rcaId: CLOSED_ID, firedAt: '2026-11-06T21:30:00.000Z',
  event: { reasonCodeId: 'rc1', reasonName: 'Gearbox failure', assetId: 'a1', assetName: 'EXT1-Main', startTime: '2026-11-05T10:33:00.000Z' },
});

export const USERS = page([{ id: 'farid', name: 'Farid' }, { id: 'leila', name: 'Leila' }]);
export const UNITS = page([{ id: 'u1', name: 'HDPE Extruder 1' }, { id: 'u2', name: 'HDPE Extruder 2' }]);
export const CAUSE = { id: CAUSE_ID, code: 'MECH-GEARBOX', name: 'Gearbox failure', description: null, category: null, parentId: null, isActive: true, activeChildren: 0, rowVersion: 1 };
