import type { RcaCaseView, RcaLinkView, RcaOutcomeView } from '@/api/v2/types/rca';

/**
 * The page 19 world (build-tasks "Fixtures"): the closed HDPE-TRAIN investigation as the before screenshots show it and
 * the Phase 0 draft. Plant zone Asia/Tehran (UTC+03:30): 04:30Z is 08:00 on the plant clock. Tab phases add their own
 * records (evidence, causes, actions, history) next to these.
 */
export const NOW = '2026-11-13T08:00:00Z';
export const CLOSED_ID = 'c1';
export const DRAFT_ID = 'c2';
export const CLOSED_TITLE = 'Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)';
export const DRAFT_TITLE = 'Pelletiser cutter vibration 2026-10-24 (UI review test case)';

const caseOf = (patch: Partial<RcaCaseView> & Pick<RcaCaseView, 'id' | 'title'>): RcaCaseView => ({
  status: 'Draft', priority: null, unitId: 'u-ext1', assetId: null, teamLeadId: null, targetCloseDate: null, actualCloseDate: null,
  createdAt: '2026-10-24T06:00:00Z', updatedAt: '2026-10-24T06:00:00Z', rowVersion: 1, description: null, teamMemberIds: [], rootCause: null,
  templateId: null, recommendations: [], evidence: [], logicTree: [], teamCharter: null, eventDiagram: { nodes: [], edges: [] }, createdBy: 'u-farid',
  consequenceClass: null, residualRisk: null, closureRequestedBy: null, closureRequestedAt: null, closureApprovedBy: null, closureApprovedAt: null,
  closureNote: null, effectivenessVerdict: null, ...patch,
});

export const CLOSED_CASE = caseOf({
  id: CLOSED_ID, title: CLOSED_TITLE, status: 'Closed', priority: 'High', teamLeadId: 'u-farid', targetCloseDate: '2026-11-30',
  actualCloseDate: '2026-10-18T14:41:00Z', createdAt: '2026-10-18T10:00:00Z', updatedAt: '2026-10-18T14:41:00Z', rowVersion: 9,
  description: 'Extruder stopped from 08:00 to 09:00, losing 28 t of capability during Grade A production.', teamMemberIds: ['u-leila', 'u-omid'],
  rootCause: 'The inspection process failed to detect progressive lubrication contamination', teamCharter: 'Mission: establish why the EXT1-Main gearbox tripped.',
  consequenceClass: 'significant', residualRisk: 'Residual risk of a repeat gearbox failure is accepted with controls.', closureRequestedBy: 'u-farid',
  closureRequestedAt: '2026-10-18T14:41:00Z', closureApprovedBy: 'u-maryam', closureApprovedAt: '2026-10-18T14:41:00Z',
  closureNote: 'Independent review: root cause evidenced.', effectivenessVerdict: 'insufficient_evidence',
});

export const DRAFT_CASE = caseOf({
  id: DRAFT_ID, title: DRAFT_TITLE,
  description: 'Pelletiser cutter vibration alarms on HDPE Extruder 1 caused repeated short stops on 24 Oct.',
});

export const CASES: Readonly<Record<string, RcaCaseView>> = { [CLOSED_ID]: CLOSED_CASE, [DRAFT_ID]: DRAFT_CASE };

const linkOf = (patch: Partial<RcaLinkView> & Pick<RcaLinkView, 'id' | 'linkType' | 'targetId'>): RcaLinkView => ({
  rcaId: CLOSED_ID, targetRevision: null, unitId: 'u-ext1', source: 'user', linkedBy: 'u-farid', linkedAt: '2026-10-18T10:05:00Z', reason: null, evidence: null, ...patch,
});

/** The trigger: the stop of 17 Oct 08:00 (event e1). */
export const EVENT_LINK = linkOf({
  id: 'l1', linkType: 'event', targetId: 'e1', targetRevision: 3, reason: 'downtime',
  evidence: { kind: 'event', event: { id: 'e1', physicalType: 'downtime', start: '2026-10-17T04:30:00Z' } },
});

/** The approved availability loss line of the stop, 28 t over 08:00–09:00. */
export const LOSS_LINE_LINK = linkOf({
  id: 'l2', linkType: 'loss_line', targetId: 'line-1', linkedAt: '2026-10-18T10:06:00Z', reason: 'Approved availability loss of 28 t',
  evidence: {
    kind: 'loss_line',
    line: { id: 'line-1', source: 'run', periodId: 'p1', runId: 'r1', kind: 'availability', quantity: '28', uom: 't', causeEventId: 'e1', segmentStart: '2026-10-17T04:30:00Z', segmentEnd: '2026-10-17T05:30:00Z' },
  },
});

export const LINKS: Readonly<Record<string, readonly RcaLinkView[]>> = { [CLOSED_ID]: [EVENT_LINK, LOSS_LINE_LINK], [DRAFT_ID]: [] };

const NOTE = 'Claimed avoided loss, approved historical loss and realized difference are separate figures; they are never added together.';

export const CLOSED_OUTCOME: RcaOutcomeView = {
  rcaId: CLOSED_ID,
  approvedHistoricalLoss: {
    lines: 1, quantities: [{ kind: 'availability', uom: 't', quantity: '28' }], view: 'contribution_margin',
    values: [{ currency: 'USD', amount: '4200', valuedLines: 1, unvaluedLines: 0, fxProvisional: false }], basis: 'approved plan lines of approved periods.',
  },
  claimedAvoided: [], realized: [], note: NOTE,
};

export const DRAFT_OUTCOME: RcaOutcomeView = {
  rcaId: DRAFT_ID, approvedHistoricalLoss: { lines: 0, quantities: [], values: [], basis: 'approved plan lines of approved periods.' }, claimedAvoided: [], realized: [], note: NOTE,
};

export const OUTCOMES: Readonly<Record<string, RcaOutcomeView>> = { [CLOSED_ID]: CLOSED_OUTCOME, [DRAFT_ID]: DRAFT_OUTCOME };

export const readinessOf = (rca: RcaCaseView) => ({
  rcaId: rca.id, status: rca.status, next: [], investigation: { blockers: [], advice: [] }, closure: { blockers: [], effectiveness: null },
  approver: { canApprove: false, reason: null }, linkedRecurrences: 0, rules: { fiveWhyGuidelineLevels: 5, consequenceClass: rca.consequenceClass },
});

/** The open "re-evaluate" recommendation of the closed investigation (D-T3). */
export const REEVALUATE_REC = {
  id: 'rec-re', eventId: 'e9', occurrenceId: null, unitId: 'u-ext1', rcaId: CLOSED_ID, trigger: 'reevaluate', state: 'open', outcome: 'recommended',
  provisional: false, source: { kind: 'policy', id: 'pol-1', version: 2 }, detail: {}, firedOn: '2026-11-01', firedAt: '2026-11-01T00:00:00Z',
  confirmedAt: null, resolvedAt: null, event: null,
};

export const UNITS = [{ id: 'u-ext1', name: 'HDPE Extruder 1' }];
export const USERS = [{ id: 'u-farid', name: 'Farid' }, { id: 'u-maryam', name: 'Maryam' }, { id: 'u-leila', name: 'Leila' }, { id: 'u-omid', name: 'Omid' }];

/** The `GET /v2/rcas` rows (the band's selector and the list), newest first. */
export const CASE_ROWS = [DRAFT_CASE, CLOSED_CASE].map(({ id, title, status, priority, unitId, assetId, teamLeadId, targetCloseDate, actualCloseDate, createdAt, updatedAt, rowVersion }) => ({
  id, title, status, priority, unitId, assetId, teamLeadId, targetCloseDate, actualCloseDate, createdAt, updatedAt, rowVersion,
  trigger: null, actions: { total: 0, done: 0, overdue: 0 },
}));
