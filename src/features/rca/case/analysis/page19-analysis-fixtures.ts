import type { RcaAnalysesView } from '@/api/v2/types/rca-analyses';
import type { RcaCaseView, RcaEvidenceItem } from '@/api/v2/types/rca';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import { CLOSED_CASE } from '../page19-fixtures';
import type { Answer } from '../page19-render';

/**
 * The analysis tab's records for the page 19 harness (phases D1 / D2): the closed HDPE-TRAIN investigation's evidence
 * and typed causes, and saved tool records. Plant zone Asia/Tehran: 14:29Z is 17:59 on the plant clock.
 */
export const SAVED_AT = '2026-10-18T14:29:00Z';

const META = { rowVersion: 3, updatedAt: SAVED_AT };

const evidenceOf = (id: string, title: string): RcaEvidenceItem => ({
  id, title, description: null, type: 'Document', source: null, collectedAt: null, collectedBy: null, category: null, location: null,
  occurredAt: null, assetId: null, severity: null, tags: [], verified: null, fiveP: null, task: null, taskDueDate: null, taskStatus: null,
  taskAssigneeId: null, verifiedBy: null, verifiedAt: null, nodeIds: [], timeSeries: null, attachments: [],
});

export const EVIDENCE: readonly RcaEvidenceItem[] = [
  evidenceOf('ev-1', 'Lubricant sample analysis LAB-OIL-EXT1-20261017'),
  evidenceOf('ev-2', 'Gearbox trip record'),
];

const causeOf = (patch: Partial<RcaCaseCauseView> & Pick<RcaCaseCauseView, 'id' | 'kind' | 'statement'>): RcaCaseCauseView => ({
  rcaId: 'c1', causeCodeId: null, causeCode: null, evidenceIds: [], nodeIds: [], createdBy: 'u-farid', createdAt: '2026-10-18T10:30:00Z',
  updatedAt: '2026-10-18T10:30:00Z', rowVersion: 1, ...patch,
});

/** A root cause with two evidence items, a direct cause on a retired code, a contributing cause without evidence. */
export const CAUSES: readonly RcaCaseCauseView[] = [
  causeOf({
    id: 'k1', kind: 'root', statement: 'The inspection process failed to detect progressive lubrication contamination', causeCodeId: 'code-1',
    causeCode: { code: 'ME-INSPECTION-GAP', name: 'Inspection plan did not detect progressive contamination', active: true }, evidenceIds: ['ev-1', 'ev-2'],
  }),
  causeOf({
    id: 'k2', kind: 'direct', statement: 'Contaminated lubricant degraded the gear lubrication film', causeCodeId: 'code-2',
    causeCode: { code: 'MAT-LUBE-CONTAM', name: 'Lubricant contamination', active: false }, evidenceIds: ['ev-2'],
  }),
  causeOf({ id: 'k3', kind: 'contributing', statement: 'No lubricant condition limits were defined for the gearbox oil' }),
];

export const NO_ANALYSES: RcaAnalysesView = { fiveWhy: null, fishbone: null, fmea: null, faultTree: null, barrier: null, change: null };

export const FIVE_WHY: NonNullable<RcaAnalysesView['fiveWhy']> = {
  id: 'fw', ...META, problem: 'Extruder stopped from 08:00 to 09:00', rootCause: 'Contamination built up unnoticed between inspections',
  whyLevels: [
    { level: 1, question: 'Why did this happen?', answer: 'The gearbox tripped on high vibration', justification: 'Historian trip record' },
    { level: 2, question: 'Why did "The gearbox tripped on high vibration" happen?', answer: 'Gear teeth were worn', justification: 'Inspection photographs' },
    { level: 3, question: 'Why did "Gear teeth were worn" happen?', answer: '', justification: '' },
  ],
};

export const FMEA: NonNullable<RcaAnalysesView['fmea']> = {
  id: 'fm', ...META, failureMode: 'Gearbox lubrication film breaks down', complete: false, method: 'rpn', rpnThreshold: 100, severityReview: 9,
  effects: [{ id: 'effect-1', description: 'Gear tooth wear and trip', severity: 8, currentControls: 'Vibration alarm' }],
  causes: [
    { id: 'cause-1', description: 'Water ingress through the breather', occurrence: 6, detection: 7, detectionControl: null, recommendedActions: ['Desiccant breather'], severity: 8, rpn: 336, actionPriority: 'high', needsAction: true, missing: [] },
    { id: 'cause-2', description: 'Particles from a worn bearing', occurrence: 3, detection: null, detectionControl: null, recommendedActions: [], severity: 8, rpn: null, actionPriority: null, needsAction: null, missing: ['detection'] },
  ],
};

export const FAULT_TREE: NonNullable<RcaAnalysesView['faultTree']> = {
  id: 'ft', ...META, topEvent: 'Extruder trip on screen-changer pressure', topEventProbability: null, topEventProbabilityReason: 'probability_missing',
  nodes: [{ id: 'node-1', type: 'BasicEvent', description: 'Gels in the feed', parentId: null, probability: null }],
};

export const ANALYSES: RcaAnalysesView = { ...NO_ANALYSES, fiveWhy: FIVE_WHY, fmea: FMEA, faultTree: FAULT_TREE };

/** The closed investigation (or the same one in another state) with its evidence. */
export const caseIn = (status: string, patch: Partial<RcaCaseView> = {}): RcaCaseView => ({ ...CLOSED_CASE, status, evidence: [...EVIDENCE], ...patch });

/** The harness answers of the analysis tab: the investigation in `status`, its causes and its saved analyses. */
export function analysisAnswers(status = 'Closed', analyses: RcaAnalysesView = ANALYSES, patch: Partial<RcaCaseView> = {}): [RegExp, Answer][] {
  return [
    [/\/rcas\/c1\/causes$/, () => CAUSES],
    [/\/rcas\/c1\/analyses$/, () => analyses],
    [/\/rcas\/c1$/, () => caseIn(status, patch)],
  ];
}
