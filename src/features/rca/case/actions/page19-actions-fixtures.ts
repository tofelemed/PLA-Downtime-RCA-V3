import type { RcaActionView, RcaCaseView, RcaRecommendationItem } from '@/api/v2/types/rca';
import type { Answer } from '../page19-render';
import { CLOSED_CASE, CLOSED_ID, DRAFT_CASE, DRAFT_ID } from '../page19-fixtures';

/**
 * Page 19 phase E records, added to the page 19 world through `stubWorkspace({ answers })`: the closed investigation's two
 * recommendations (Done) and two actions (Done, one with the verdict "Not enough evidence yet"), and the draft answered as
 * an open investigation in Analysis whose actions belong to Leila and Omid. Plant zone Asia/Tehran (UTC+03:30).
 */
export const OPEN_ID = DRAFT_ID;

const actionOf = (patch: Partial<RcaActionView> & Pick<RcaActionView, 'id' | 'rcaId' | 'title'>): RcaActionView => ({
  description: null, ownerId: null, dueDate: null, status: 'open', actionType: null, evidenceExpected: 'A revised procedure or record reference',
  completionEvidenceRef: null, completionAttachments: [], hasEvidence: false, completedAt: null, completionVerifiedBy: null, verificationWindowStart: null,
  verificationWindowEnd: null, verificationMethod: null, verifierId: null, verificationWindowLocked: false, baseline: null, postAction: null,
  verificationStatus: 'not_planned', verdict: null, claimedAvoidedLoss: null, cancelReason: null, cancelledBy: null, cancelledAt: null, recommendationId: null,
  linkedTask: null, taskCompletedAt: null, createdAt: '2026-10-18T10:10:00Z', rowVersion: 1, ...patch,
});

export const CORRECTIVE = actionOf({
  id: 'a1', rcaId: CLOSED_ID, title: 'Corrective: replace the damaged pinion and flush the gearbox oil', ownerId: 'u-omid', dueDate: '2026-10-18T20:30:00Z',
  status: 'done', actionType: 'repair', completedAt: '2026-10-18T14:30:00Z', completionVerifiedBy: 'u-farid', completionEvidenceRef: 'WO-EXT1-20261017-01',
  hasEvidence: true, verificationWindowLocked: true, recommendationId: 'rec-1',
});

const EXPOSURE = { from: '2026-07-19T20:30:00Z', to: '2026-10-17T04:30:00Z', incidents: 1, downtimeSeconds: '3600', exposureSeconds: '86400', coverage: '0.042', unknownSeconds: '7444800' };

export const PREVENTIVE = actionOf({
  id: 'a2', rcaId: CLOSED_ID, title: 'Preventive: revise gearbox contamination detection and response', ownerId: 'u-leila', dueDate: '2026-11-14T20:30:00Z',
  status: 'done', actionType: 'procedure_change', completedAt: '2026-10-18T14:36:00Z', completionVerifiedBy: 'u-farid', hasEvidence: true, verificationMethod: 'Record review',
  verifierId: 'u-farid', verificationWindowLocked: true, verificationStatus: 'evaluated', verdict: 'insufficient_evidence', recommendationId: 'rec-2',
  claimedAvoidedLoss: { amount: '4200', currency: 'USD' },
  baseline: { metric: 'recurrences', windowDays: 90, value: '1', declared: false, window: EXPOSURE, criteria: { requiredReduction: 0.5, minExposureHours: 720, zeroRepeat: false, policyVersion: 1 } },
  postAction: {
    windowDays: 1, recurrences: 0, observedLossSeconds: '0', from: '2026-10-18T14:36:00Z', to: '2026-10-19T08:18:00Z', evaluatedAt: '2026-10-18T14:40:00Z',
    realized: { metric: 'recurrences', expected: '0.0111', observed: '0', difference: '0.0111' },
    effectiveness: {
      verdict: 'insufficient_evidence', baselineRate: '41.67', postRate: '0', reduction: '1', mtbfLowerBound95Hours: null,
      reasons: ['Only 17.7 run hours after the action; at least 720 are needed.'], coverage: { baseline: '0.042', post: '0.024', minimum: '0.95' },
    },
  },
});

const recOf = (patch: Partial<RcaRecommendationItem> & Pick<RcaRecommendationItem, 'id' | 'title'>): RcaRecommendationItem => ({
  description: null, priority: null, ownerId: null, dueDate: null, status: 'Open', estimatedCost: null, actions: [], ...patch,
});

export const CLOSED_RECS = [
  recOf({
    id: 'rec-1', title: 'Restore gearbox function: replace the damaged pinion and the contaminated oil', priority: 'High', ownerId: 'u-omid',
    dueDate: '2026-10-18T20:30:00Z', status: 'Completed', actions: [{ id: CORRECTIVE.id, title: CORRECTIVE.title, status: 'done' }],
  }),
  recOf({
    id: 'rec-2', title: 'Revise gearbox contamination detection and response', ownerId: 'u-leila', dueDate: '2026-11-14T20:30:00Z', status: 'Completed',
    estimatedCost: '1250.50', actions: [{ id: PREVENTIVE.id, title: PREVENTIVE.title, status: 'done' }],
  }),
];

export const LEILA_ACTION = actionOf({
  id: 'b1', rcaId: OPEN_ID, title: 'Add a monthly oil sample to the gearbox PM', ownerId: 'u-leila', dueDate: '2026-11-19T20:30:00Z', status: 'in_progress',
  verificationStatus: 'due', recommendationId: 'rec-open', verificationWindowStart: '2026-10-25', verificationWindowEnd: '2026-11-10',
});

export const OMID_ACTION = actionOf({
  id: 'b2', rcaId: OPEN_ID, title: 'Replace the breather with a desiccant breather', ownerId: 'u-omid', status: 'open', verificationStatus: 'pending',
  linkedTask: { id: 't1', status: 'Completed', assigneeId: 'u-omid', dueDate: null, completedAt: '2026-11-01T06:00:00Z' }, taskCompletedAt: '2026-11-01T06:00:00Z',
});

export const OPEN_REC = recOf({ id: 'rec-open', title: 'Train the fitters on oil sampling', priority: 'Medium', actions: [{ id: LEILA_ACTION.id, title: LEILA_ACTION.title, status: 'in_progress' }] });

export const CLOSED_WITH_RECS: RcaCaseView = { ...CLOSED_CASE, recommendations: CLOSED_RECS };
export const OPEN_CASE: RcaCaseView = { ...DRAFT_CASE, status: 'Analysis', teamLeadId: 'u-farid', teamMemberIds: ['u-leila', 'u-omid'], recommendations: [OPEN_REC] };

/** The phase E answers: both investigations with their recommendations, and their actions. */
export const ACTION_ANSWERS: readonly [RegExp, Answer][] = [
  [new RegExp(`/rcas/${CLOSED_ID}$`), () => CLOSED_WITH_RECS],
  [new RegExp(`/rcas/${OPEN_ID}$`), () => OPEN_CASE],
  [new RegExp(`/rcas/${CLOSED_ID}/actions$`), () => [CORRECTIVE, PREVENTIVE]],
  [new RegExp(`/rcas/${OPEN_ID}/actions$`), () => [LEILA_ACTION, OMID_ACTION]],
];
