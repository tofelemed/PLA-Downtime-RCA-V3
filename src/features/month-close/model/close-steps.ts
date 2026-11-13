import type { MonthCloseStep, MonthCloseView } from '@/api/v2/types/month-close';
import type { Capabilities } from '@/features/auth/capabilities';

/** Why finance cannot sign off yet; null when it can. */
export function signOffReason(view: MonthCloseView, needsReview: boolean): string | null {
  if (view.state === 'open') return 'Plant management closes the quantities first (every period approved, the month ended).';
  if (needsReview) return 'The materiality review comes first.';
  return null;
}

type StepCapabilities = Pick<Capabilities, 'canCloseMonthQuantities' | 'canReviewMonthMateriality' | 'canSignOffMonth' | 'canReopenMonth'>;

/**
 * Which steps the user may see in this state (display only — the server decides and refuses). Finance's
 * own steps stay visible, disabled with a reason, until they are reachable (QA P-7).
 */
export function stepsOf(view: MonthCloseView, caps: StepCapabilities) {
  const { state, signOffs } = view;
  const needsReview = signOffs.materialityRequired && !signOffs.materialityReviewedBy;
  return {
    close: state === 'open' && caps.canCloseMonthQuantities,
    review: state === 'quantities_closed' && needsReview && caps.canReviewMonthMateriality,
    signOff: (state === 'open' || state === 'quantities_closed') && caps.canSignOffMonth,
    lock: state !== 'locked' && caps.canSignOffMonth,
    reopen: (state === 'quantities_closed' || state === 'finance_signed_off') && caps.canReopenMonth,
    needsReview,
    signOffWhy: signOffReason(view, needsReview),
    lockWhy: state === 'finance_signed_off' ? null : 'Finance signs off the month first; the lock comes after the sign-off.',
  };
}

export type CloseSteps = ReturnType<typeof stepsOf>;

/** Keeps only the steps an embedding page offers (the approval page shows the one step waiting). */
export function onlySteps(steps: CloseSteps, only?: readonly MonthCloseStep[]): CloseSteps {
  if (!only) return steps;
  return {
    ...steps,
    close: steps.close && only.includes('close-quantities'),
    review: steps.review && only.includes('materiality-review'),
    signOff: steps.signOff && only.includes('finance-sign-off'),
    lock: steps.lock && only.includes('lock'),
    reopen: steps.reopen && only.includes('reopen'),
  };
}

export type PrimaryStep = 'close' | 'review' | 'signOff' | null;

/**
 * The one primary step of the card (page 37 ruling 13): the first reachable of close, review and sign-off — never the
 * lock or the reopen. A step shown but not reachable yet stays outline. `signedQuantities`: the user closed the
 * quantities and is not SuperAdmin, so finance sign-off needs someone else.
 */
export function primaryStepOf(view: MonthCloseView, steps: CloseSteps, signedQuantities: boolean): PrimaryStep {
  if (steps.close && view.prerequisites.met) return 'close';
  if (steps.review) return 'review';
  if (steps.signOff && steps.signOffWhy === null && !signedQuantities) return 'signOff';
  return null;
}
