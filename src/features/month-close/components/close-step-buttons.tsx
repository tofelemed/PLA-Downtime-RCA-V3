import type { PrimaryStep } from '../model/close-steps';
import { StepConfirm, type StepConfirmProps } from './step-confirm';
import type { StepContext } from './use-close-step-context';

export type StepKey = 'close' | 'review' | 'signOff' | 'lock' | 'reopen';

type ConfirmSpec = Omit<StepConfirmProps, 'children'>;

const emphasisOf = (primary: PrimaryStep, step: Exclude<PrimaryStep, null>) => (primary === step ? 'primary' : 'outline');

function closeSpec({ view, primary, busy, texts, run }: StepContext): ConfirmSpec {
  return { trigger: 'Close quantities…', testId: 'step-close-quantities', emphasis: emphasisOf(primary, 'close'), disabled: busy || !view.prerequisites.met, disabledReason: texts.blockedWhy, title: `Close the quantities of ${texts.month}?`, description: "You confirm every period of the month is approved. Finance signs off next; nobody can revise the month's periods until it is reopened.", extraDescription: texts.leftOutSentence, confirmLabel: 'Close quantities', onConfirm: run('close-quantities') };
}

function reviewSpec({ primary, busy, run }: StepContext): ConfirmSpec {
  return { trigger: 'Review materiality…', testId: 'step-materiality-review', emphasis: emphasisOf(primary, 'review'), disabled: busy, title: 'Confirm the material adjustments?', description: "The month's adjustments reach the materiality threshold; your review comes before the finance sign-off.", confirmLabel: 'Confirm review', onConfirm: run('materiality-review') };
}

function signOffSpec({ steps, primary, busy, texts, run, signedQuantities }: StepContext): ConfirmSpec {
  return { trigger: 'Finance sign-off…', testId: 'step-finance-sign-off', emphasis: emphasisOf(primary, 'signOff'), disabled: busy || steps.signOffWhy !== null || signedQuantities, disabledReason: steps.signOffWhy, title: `Sign off ${texts.month} for finance?`, description: 'Record the finance sign-off. SuperAdmin may also have closed the quantities; other signers must be independent.', confirmLabel: 'Sign off', onConfirm: run('finance-sign-off') };
}

function lockSpec({ steps, busy, texts, run }: StepContext): ConfirmSpec {
  return { trigger: 'Lock month…', testId: 'step-lock', destructive: true, typedConfirmation: texts.month, disabled: busy || steps.lockWhy !== null, disabledReason: steps.lockWhy, title: `Lock ${texts.month}?`, description: 'This cannot be undone: a locked month is never reopened. After the lock, approved periods change only through change proposals, marked after close.', extraDescription: texts.leftOutSentence, confirmLabel: 'Lock month', onConfirm: run('lock') };
}

function reopenSpec({ busy, texts, run }: StepContext): ConfirmSpec {
  return { trigger: 'Reopen…', testId: 'step-reopen', destructive: true, textRequired: true, disabled: busy, title: `Reopen ${texts.month}?`, description: 'Every sign-off is cleared; the month is closed again from the start.', confirmLabel: 'Reopen month', onConfirm: run('reopen') };
}

const SPECS: Readonly<Record<StepKey, (ctx: StepContext) => ConfirmSpec>> = {
  close: closeSpec,
  review: reviewSpec,
  signOff: signOffSpec,
  lock: lockSpec,
  reopen: reopenSpec,
};

/** One month close step behind its confirmation, when the user may take it in this state; nothing otherwise. */
export function StepButton({ ctx, step }: { ctx: StepContext; step: StepKey }) {
  if (!ctx.steps[step]) return null;
  return <StepConfirm {...SPECS[step](ctx)}>{ctx.problem}</StepConfirm>;
}
