import type { FmeaContent, FmeaRecord, FmeaScoredCause } from '@/api/v2/types/rca-analyses';

/** The editable content of a saved record: without what the server computed and without effect detection. */
export function contentOf(record: FmeaRecord | null, fallbackMode: string): FmeaContent {
  return {
    failureMode: record?.failureMode ?? fallbackMode,
    effects: (record?.effects ?? []).map(({ id, description, severity, currentControls }) => ({ id, description, severity, currentControls })),
    causes: (record?.causes ?? []).map(({ id, description, occurrence, detection, detectionControl, recommendedActions }) => ({
      id,
      description,
      occurrence,
      detection,
      detectionControl,
      recommendedActions,
    })),
  };
}

const RATING_WORDS: Readonly<Record<string, string>> = { severity: 'severity', occurrence: 'occurrence', detection: 'detection' };

export interface CauseScore {
  /** the assessment in words: the priority, the missing ratings, "No action needed" or "Scored after save" (null: none) */
  text: string | null;
  /** the scoring says it needs action (RPN at or over the threshold, high priority or severe): a "Needs action" badge */
  needsAction: boolean;
}

/** The RPN column of a cause: the computed number, or "—" before a save or while a rating is missing. */
export const rpnText = (scored: FmeaScoredCause | undefined): string => (scored?.rpn === null || scored?.rpn === undefined ? '—' : String(scored.rpn));

/**
 * The assessment column (beside the RPN column): the priority, and "needs action" as its own flag (page 19 ruling 29: a
 * warning badge, a pending decision rather than an alarm); the missing ratings, or "Scored after save".
 */
export function causeStatus(scored: FmeaScoredCause | undefined): CauseScore {
  if (!scored) return { text: 'Scored after save', needsAction: false };
  if (scored.missing.length > 0) return { text: `Incomplete: ${scored.missing.map((rating) => RATING_WORDS[rating] ?? rating).join(', ')} missing`, needsAction: false };
  const priority = scored.actionPriority ? `Priority ${scored.actionPriority}` : null;
  if (scored.needsAction) return { text: priority, needsAction: true };
  return { text: priority ?? (scored.needsAction === false ? 'No action needed' : '—'), needsAction: false };
}

/** The scoring rules of the saved record, in words (the tool's help, page 19 ruling 29); before a first save, the rule alone. */
export function rulesText(record: Pick<FmeaRecord, 'method' | 'rpnThreshold' | 'severityReview'> | null): string {
  if (!record) return 'Scored with the RCA policy rules when saved.';
  const method = record.method === 'action_priority' ? 'action priority' : 'RPN (worst severity × occurrence × detection)';
  return `Scored with the RCA policy rules when saved: ${method}; needs action from RPN ${record.rpnThreshold} or severity ${record.severityReview}.`;
}
