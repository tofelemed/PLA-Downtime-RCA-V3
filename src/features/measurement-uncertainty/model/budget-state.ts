import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';

export type BudgetState = 'proposed' | 'in_force' | 'approved_future' | 'ended' | 'rejected';

/** One word per budget state (page 38 ruling 6); "Approved" alone never shows, it misstates an ended budget. */
export const BUDGET_STATE_LABELS: Readonly<Record<BudgetState, string>> = {
  proposed: 'Waiting for approval',
  in_force: 'In force',
  approved_future: 'Approved, not yet in force',
  ended: 'Ended',
  rejected: 'Rejected',
};

/**
 * The state a budget shows, from the server's `state`, `inForce` and `effectiveTo` only: nothing is compared with the
 * clock in the browser.
 */
export function budgetStateOf(budget: Pick<UncertaintyBudgetView, 'state' | 'inForce' | 'effectiveTo'>): BudgetState {
  if (budget.state === 'proposed') return 'proposed';
  if (budget.state === 'rejected') return 'rejected';
  if (budget.inForce) return 'in_force';
  return budget.effectiveTo ? 'ended' : 'approved_future';
}
