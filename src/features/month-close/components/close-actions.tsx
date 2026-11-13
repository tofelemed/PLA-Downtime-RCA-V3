import type { ReactNode } from 'react';
import { useMonthCloseStep } from '@/api/v2/queries/month-close';
import type { MonthCloseStep, MonthCloseView } from '@/api/v2/types/month-close';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { closeBlockedReason, uncoveredCountOf, uncoveredSentence } from '../model/close-blockers';
import { onlySteps, primaryStepOf, stepsOf, type CloseSteps, type PrimaryStep } from '../model/close-steps';
import { monthLabelOf } from '../model/month-label';
import { StepConfirm } from './step-confirm';

/** What every step of the card shares. */
interface StepContext {
  view: MonthCloseView;
  steps: CloseSteps;
  primary: PrimaryStep;
  busy: boolean;
  signedQuantities: boolean;
  /** the month as shown, the reason "Close quantities…" waits, the days the close leaves out (Ask 1) */
  texts: { month: string; blockedWhy: string | null; leftOutSentence: string | null };
  run: (step: MonthCloseStep) => (text: string) => Promise<unknown>;
  problem: ReactNode;
}

const emphasisOf = (primary: PrimaryStep, step: Exclude<PrimaryStep, null>) => (primary === step ? 'primary' : 'outline');

/** The month's texts the steps name: the month as shown, when it ends (ruling 14), the days left out (ruling 27). */
function useStepTexts(view: MonthCloseView): StepContext['texts'] {
  const pref = useCalendarPreference();
  const endText = formatShortDateTime(view.prerequisites.monthEndsAt, { timeZone: view.deadlines.timezone, ...pref });
  const leftOut = uncoveredCountOf(view);
  return {
    month: monthLabelOf(view.monthKey, view.calendar, pref.digits),
    blockedWhy: closeBlockedReason(view, endText),
    leftOutSentence: leftOut > 0 ? uncoveredSentence(leftOut) : null,
  };
}

/** Close, review and sign-off: the reachable one primary, the others outline with their reason beside them. */
function SigningSteps({ ctx }: { ctx: StepContext }) {
  const { view, steps, primary, busy, texts, run, problem } = ctx;
  return (
    <div className="flex flex-wrap gap-2">
      {steps.close && (
        <StepConfirm trigger="Close quantities…" testId="step-close-quantities" emphasis={emphasisOf(primary, 'close')} disabled={busy || !view.prerequisites.met} disabledReason={texts.blockedWhy} title={`Close the quantities of ${texts.month}?`} description="You confirm every period of the month is approved. Finance signs off next; nobody can revise the month's periods until it is reopened." extraDescription={texts.leftOutSentence} confirmLabel="Close quantities" onConfirm={run('close-quantities')}>
          {problem}
        </StepConfirm>
      )}
      {steps.review && (
        <StepConfirm trigger="Review materiality…" testId="step-materiality-review" emphasis={emphasisOf(primary, 'review')} disabled={busy} title="Confirm the material adjustments?" description="The month's adjustments reach the materiality threshold; your review comes before the finance sign-off." confirmLabel="Confirm review" onConfirm={run('materiality-review')}>
          {problem}
        </StepConfirm>
      )}
      {steps.signOff && (
        <StepConfirm trigger="Finance sign-off…" testId="step-finance-sign-off" emphasis={emphasisOf(primary, 'signOff')} disabled={busy || steps.signOffWhy !== null || ctx.signedQuantities} disabledReason={steps.signOffWhy} title={`Sign off ${texts.month} for finance?`} description="Record the finance sign-off. SuperAdmin may also have closed the quantities; other signers must be independent." confirmLabel="Sign off" onConfirm={run('finance-sign-off')}>
          {problem}
        </StepConfirm>
      )}
    </div>
  );
}

/** Lock and reopen on their own line under a rule, apart from the sign-offs (forms rule: the destructive one apart). */
function DestructiveSteps({ ctx }: { ctx: StepContext }) {
  const { steps, busy, texts, run, problem } = ctx;
  if (!steps.lock && !steps.reopen) return null;
  return (
    <div className="flex flex-wrap gap-2 border-t pt-3" data-testid="close-destructive-steps">
      {steps.lock && (
        <StepConfirm trigger="Lock month…" testId="step-lock" destructive typedConfirmation={texts.month} disabled={busy || steps.lockWhy !== null} disabledReason={steps.lockWhy} title={`Lock ${texts.month}?`} description="This cannot be undone: a locked month is never reopened. After the lock, approved periods change only through change proposals, marked after close." extraDescription={texts.leftOutSentence} confirmLabel="Lock month" onConfirm={run('lock')}>
          {problem}
        </StepConfirm>
      )}
      {steps.reopen && (
        <StepConfirm trigger="Reopen…" testId="step-reopen" destructive textRequired disabled={busy} title={`Reopen ${texts.month}?`} description="Every sign-off is cleared; the month is closed again from the start." confirmLabel="Reopen month" onConfirm={run('reopen')}>
          {problem}
        </StepConfirm>
      )}
    </div>
  );
}

/**
 * The month close steps of the signed-in user, each behind a confirmation; refusals are shown in words (page 37
 * rulings 13, 14). Shared with the approval page's inline month step, which passes `only`.
 */
export function CloseActions({ view, only }: { view: MonthCloseView; only?: readonly MonthCloseStep[] }) {
  const caps = useCapabilities();
  const userId = useCurrentUserId();
  const command = useMonthCloseStep();
  const steps = onlySteps(stepsOf(view, caps), only);
  const signedQuantities = !caps.isSuperAdmin && userId !== null && view.signOffs.quantitiesClosedBy?.id === userId;
  const ctx: StepContext = {
    view,
    steps,
    primary: primaryStepOf(view, steps, signedQuantities),
    busy: command.isPending,
    signedQuantities,
    texts: useStepTexts(view),
    run: (step) => (text) => command.submit({ month: view.monthKey, step, text }),
    problem: command.error ? <FriendlyErrorAlert error={command.error} /> : null,
  };
  return (
    <div id="close-actions" className="scroll-mt-24 space-y-3" data-testid="close-actions">
      <SigningSteps ctx={ctx} />
      {steps.signOff && signedQuantities && <p className="text-sm text-muted-foreground" data-testid="close-sod">You closed the quantities; finance sign-off needs someone else.</p>}
      <DestructiveSteps ctx={ctx} />
      {ctx.problem}
    </div>
  );
}
