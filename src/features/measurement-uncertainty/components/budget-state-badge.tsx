import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { BUDGET_STATE_TONES } from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { BUDGET_STATE_LABELS, budgetStateOf } from '../model/budget-state';

/** A budget's state as tone, glyph and word (page 38 ruling 6), from the shared tone map. */
export function BudgetStateBadge({ budget }: { budget: Pick<UncertaintyBudgetView, 'state' | 'inForce' | 'effectiveTo'> }) {
  const state = budgetStateOf(budget);
  const tone = toneOf(BUDGET_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="budget-state" data-budget-state={state}>
      {BUDGET_STATE_LABELS[state]}
    </StatusBadge>
  );
}
