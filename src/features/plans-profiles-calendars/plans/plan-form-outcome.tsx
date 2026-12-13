import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import type { StepOutcome } from '@/features/ux-kit/step-form';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import type { PlanFormMode } from '../hooks/use-plan-form';
import { refusalOf } from '../model/refusal';

/** The plans list: "All plans" after a save. */
export const PLANS_LIST = '/planning';

/** What was saved, by mode: a new plan is draft version 1, a draft keeps its number, a new version is the next one. */
export function savedTitle(mode: PlanFormMode): string {
  if (mode.kind === 'create') return 'Plan saved as draft version 1';
  if (mode.kind === 'edit') return `Draft version ${mode.version.version} saved`;
  return `Version ${mode.version.version + 1} created as a draft`;
}

/** The success end of the plan form: "Open plan" (primary) and "All plans" (secondary). */
export function savedOutcome(mode: PlanFormMode, planId: string): StepOutcome {
  return {
    kind: 'success',
    title: savedTitle(mode),
    actions: (
      <>
        <Button asChild data-testid="plan-saved-open">
          <Link to={`/planning/plans/${planId}`}>Open plan</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to={PLANS_LIST}>All plans</Link>
        </Button>
      </>
    ),
  };
}

/**
 * The failure end: the refusal's title and plain reason, and the way back to the form, where the full refusal (its
 * conflicting versions and field messages) stays above the save.
 */
export function useRefusedOutcome(error: unknown, onBack: () => void): StepOutcome | null {
  const words = useSiteWords();
  const refusal = refusalOf(error);
  if (!refusal) return null;
  return {
    kind: 'error',
    title: refusal.title,
    detail: words(describeError(error).message),
    actions: (
      <Button type="button" onClick={onBack} data-testid="plan-refused-back">
        Back to the form
      </Button>
    ),
  };
}
