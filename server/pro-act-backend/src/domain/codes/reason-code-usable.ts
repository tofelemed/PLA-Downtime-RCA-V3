/** Why a reason code cannot be set on an event (D-P7-5, D11). */
export type ReasonCodeUnusable = 'retired' | 'not_yet_effective' | 'not_leaf';

export const REASON_CODE_UNUSABLE: readonly ReasonCodeUnusable[] = [
  'retired',
  'not_yet_effective',
  'not_leaf',
];

/** A reason code as the usability rule reads it. */
export interface ReasonCodeState {
  isActive: boolean;
  effectiveFrom: Date | null;
  effectiveTo: Date | null;
  updatedAt: Date;
}

/** A reason code of one plant with what the rule needs (`hasActiveChild`: an active code has it as parent). */
export interface ReasonCodeFacts extends ReasonCodeState {
  id: string;
  hasActiveChild: boolean;
}

/**
 * Whether a reason code may be set on an event starting at `at` (D-P7-5, D11): active (a deactivated code is
 * retired, whatever its dates: the resolver dates a legacy one from its last update, `updatedAt`), effective at
 * `at` (`effective_from` ≤ at < `effective_to`) and a leaf (no active child). Null = usable; otherwise the first failing rule.
 */
export function reasonCodeUsableAt(
  code: ReasonCodeState,
  at: Date,
  hasActiveChild: boolean,
): ReasonCodeUnusable | null {
  if (!code.isActive) return 'retired';
  const end = code.effectiveTo;
  if (end !== null && at.getTime() >= end.getTime()) return 'retired';
  const start = code.effectiveFrom;
  if (start !== null && at.getTime() < start.getTime()) {
    return 'not_yet_effective';
  }
  return hasActiveChild ? 'not_leaf' : null;
}

/** On-screen words of a refusal reason (422 `REASON_CODE_NOT_USABLE`, the gateway's `unknown_code` detail). */
export function unusableText(reason: ReasonCodeUnusable): string {
  switch (reason) {
    case 'retired':
      return 'the code is retired';
    case 'not_yet_effective':
      return 'the code is not in force yet at the stop start';
    case 'not_leaf':
      return 'the code has sub-codes; choose one of them';
  }
}
