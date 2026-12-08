/**
 * P4 review #8: the request bodies that let investigations A and B pass their gates — the 5-Why with evidence per
 * level (CA6), a complete FMEA (CA5), the actions (a finished one with evidence and an ended verification window,
 * CA2 / CA4) — and which refusals of a move are the case's gates (reported, never forced) rather than a path bug.
 */
import {
  ScheduledAction,
  ScheduledFmea,
  ScheduledInvestigation,
} from './investigations';

/** 422 codes of the case's gates; anything else (INVALID_TRANSITION included) is a seeder bug and is rethrown. */
const GATE_CODES = ['INVESTIGATION_BLOCKED', 'CLOSE_BLOCKED'];

export function isGateRefusal(status: number, code: string | null): boolean {
  return status === 422 && code !== null && GATE_CODES.includes(code);
}

/** A plan date as the instant the API takes (noon UTC: the same Tehran date). */
export const dayInstant = (date: string) => `${date}T12:00:00Z`;

/**
 * The case as farid opens it: the minor tier (CA7: a 5-Why is enough, no minimum team) and the written root cause
 * the investigation gate reads beside the coded cause.
 */
export function caseBody(
  spec: ScheduledInvestigation,
  refs: { unitId: string; assetId: string; leadId: string | null },
): Record<string, unknown> {
  return {
    title: spec.title,
    description: spec.description,
    status: spec.target === 'Draft' ? 'Draft' : 'In Progress',
    priority: spec.priority,
    consequenceClass: 'minor',
    unitId: refs.unitId,
    assetId: refs.assetId,
    teamLeadId: refs.leadId,
    targetCloseDate: dayInstant(spec.targetCloseDate),
    ...(spec.rootCause ? { rootCause: spec.rootCause.statement } : {}),
  };
}

export function fiveWhyBody(
  spec: ScheduledInvestigation,
): Record<string, unknown> | null {
  if (!spec.fiveWhy || !spec.rootCause) return null;
  return {
    problem: spec.title,
    whyLevels: spec.fiveWhy.map((level, index) => ({
      level: index + 1,
      question: index === 0 ? 'Why did it stop?' : 'Why?',
      answer: level.answer,
      justification: level.evidence,
    })),
    rootCause: spec.rootCause.statement,
  };
}

export function fmeaBody(fmea: ScheduledFmea): Record<string, unknown> {
  return {
    failureMode: fmea.failureMode,
    effects: [
      {
        id: 'e1',
        description: fmea.effect,
        severity: fmea.severity,
        currentControls: fmea.controls,
      },
    ],
    causes: [
      {
        id: 'c1',
        description: fmea.cause,
        occurrence: fmea.occurrence,
        detection: fmea.detection,
      },
    ],
  };
}

/**
 * Who owns an action: a finished one belongs to leila, who carried it out, because farid (the lead) marks it done after
 * checking its evidence and an owner may not mark their own action done (SEPARATION_OF_DUTIES); open ones are farid's.
 */
export function actionOwner(action: ScheduledAction): 'leila' | 'farid' {
  return action.done ? 'leila' : 'farid';
}

export function actionBody(
  action: ScheduledAction,
  ownerId: string | null,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: action.title,
    actionType: action.actionType,
    ownerId,
    dueDate: dayInstant(action.dueDate),
    status: action.done ? 'done' : 'open',
  };
  if (!action.done) return body;
  return {
    ...body,
    completedAt: action.done.completedAt,
    completionEvidenceRef: action.done.evidence,
    verificationWindowStart: action.done.verifyFrom,
    verificationWindowEnd: action.done.verifyTo,
    baseline: { metric: 'recurrences' },
  };
}
