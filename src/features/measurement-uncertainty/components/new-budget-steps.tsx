import type { FormStep } from '@/features/ux-kit/step-form';
import { BUDGET_STEP_LABELS, BUDGET_STEPS, stepBlockedReason, type BudgetStepKey } from '../model/budget-steps';
import { BudgetReview } from './budget-review';
import { ComponentsEditor } from './components-editor';
import { CorrelationsEditor } from './correlations-editor';
import { BoundaryStep, EvidenceStep, ResultStep } from './new-budget-step-parts';
import type { BudgetDraft } from './use-budget-draft';

function stepContent(key: BudgetStepKey, draft: BudgetDraft, timezone: string) {
  const { values, set } = draft;
  switch (key) {
    case 'boundary':
      return <BoundaryStep draft={draft} />;
    case 'components':
      return <ComponentsEditor rows={values.components} uom={values.uom} invalidRows={[]} onChange={(rows) => set('components', rows)} />;
    case 'correlations':
      return <CorrelationsEditor rows={values.correlations} components={values.components} invalidRows={[]} onChange={(rows) => set('correlations', rows)} />;
    case 'result':
      return <ResultStep draft={draft} />;
    case 'evidence':
      return <EvidenceStep draft={draft} timezone={timezone} />;
    default:
      return <BudgetReview values={values} result={draft.preview.data ?? null} timezone={timezone} />;
  }
}

/**
 * The steps of "New budget" (owner 13 Dec 2026): Boundary · Components · Correlations (optional) · Result · Evidence &
 * dates · Review. Each Next stays closed, saying why, until the step passes the form's own checks (`validateBudget`).
 */
export function newBudgetSteps(draft: BudgetDraft, timezone: string): FormStep[] {
  return BUDGET_STEPS.map((key) => ({
    key,
    label: BUDGET_STEP_LABELS[key],
    content: stepContent(key, draft, timezone),
    blockedReason: stepBlockedReason(draft.values, key),
  }));
}
