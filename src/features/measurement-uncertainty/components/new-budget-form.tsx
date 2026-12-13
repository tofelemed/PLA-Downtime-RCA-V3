import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { BUDGET_STEPS } from '../model/budget-steps';
import { newBudgetSteps } from './new-budget-steps';
import { useBudgetDraft, type BudgetDraft } from './use-budget-draft';

export interface NewBudgetFormProps {
  unitId: string;
  timezone: string;
  /** the budget list of the unit: Cancel and "Open budgets" go there */
  listTo: string;
}

/** Saved: "Open budgets" back to the list, at the new budget's block. Refused: the reason and the way back to the form. */
function outcomeOf(draft: BudgetDraft, listTo: string): StepOutcome | null {
  if (draft.savedId) {
    return {
      kind: 'success',
      title: 'Budget proposed for approval',
      actions: (
        <Button asChild data-testid="budget-saved-open">
          <Link to={`${listTo}#uncertainty-budget-${draft.savedId}`}>Open budgets</Link>
        </Button>
      ),
    };
  }
  if (draft.propose.error === null) return null;
  return {
    kind: 'error',
    title: 'The budget was not saved',
    detail: describeError(draft.propose.error).message,
    actions: (
      <Button type="button" variant="secondary" onClick={() => draft.propose.reset()} data-testid="budget-refused-back">
        Back
      </Button>
    ),
  };
}

/**
 * "New budget" (SME E4, owner 13 Dec 2026) as a step form on the shared kit: one boundary's components, optional
 * correlations and coverage factor, the server's result, the calibration evidence and the next review, then the review
 * and "Propose budget". Leaving with typed values asks first, Cancel included.
 */
export function NewBudgetForm({ unitId, timezone, listTo }: NewBudgetFormProps) {
  const draft = useBudgetDraft(unitId);
  const state = useSteps(BUDGET_STEPS.length);
  const navigate = useNavigate();
  const { confirmLeave } = useUnsavedChangesGuard(draft.dirty);
  return (
    <StepForm
      testId="budget-form"
      steps={newBudgetSteps(draft, timezone)}
      state={state}
      submitLabel="Propose budget"
      onSubmit={() => void draft.submit()}
      submitting={draft.propose.isPending}
      onCancel={() => void confirmLeave().then((leave) => leave && navigate(listTo))}
      outcome={outcomeOf(draft, listTo)}
    />
  );
}
