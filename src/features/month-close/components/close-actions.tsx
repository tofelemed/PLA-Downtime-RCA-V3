import type { MonthCloseStep, MonthCloseView } from '@/api/v2/types/month-close';
import { StepButton } from './close-step-buttons';
import { useCloseStepContext, type StepContext } from './use-close-step-context';

/** Close, review and sign-off: the reachable one primary, the others outline with their reason beside them. */
function SigningSteps({ ctx }: { ctx: StepContext }) {
  return (
    <div className="flex flex-wrap gap-2">
      <StepButton ctx={ctx} step="close" />
      <StepButton ctx={ctx} step="review" />
      <StepButton ctx={ctx} step="signOff" />
    </div>
  );
}

/** Lock and reopen on their own line under a rule, apart from the sign-offs (forms rule: the destructive one apart). */
function DestructiveSteps({ ctx }: { ctx: StepContext }) {
  if (!ctx.steps.lock && !ctx.steps.reopen) return null;
  return (
    <div className="flex flex-wrap gap-2 border-t pt-3" data-testid="close-destructive-steps">
      <StepButton ctx={ctx} step="lock" />
      <StepButton ctx={ctx} step="reopen" />
    </div>
  );
}

/** The separation-of-duties line under a sign-off the user cannot give (it blocks the action, so it stays a line). */
export function SodNote({ ctx }: { ctx: StepContext }) {
  if (!ctx.steps.signOff || !ctx.signedQuantities) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="close-sod">
      You closed the quantities; finance sign-off needs someone else.
    </p>
  );
}

/**
 * The month close steps of the signed-in user, each behind a confirmation; refusals are shown in words (page 37
 * rulings 13, 14). The approval page's inline month step passes `only`; the month close page places each step on its
 * own node of the progress line instead (`close-progress.tsx`).
 */
export function CloseActions({ view, only }: { view: MonthCloseView; only?: readonly MonthCloseStep[] }) {
  const ctx = useCloseStepContext(view, only);
  return (
    <div id="close-actions" className="scroll-mt-24 space-y-3" data-testid="close-actions">
      <SigningSteps ctx={ctx} />
      <SodNote ctx={ctx} />
      <DestructiveSteps ctx={ctx} />
      {ctx.problem}
    </div>
  );
}
