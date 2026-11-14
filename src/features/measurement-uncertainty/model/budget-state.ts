import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { approvalVersionStateOf } from '@/features/ux-kit/labels/approval-version-state';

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
 * The state a budget shows, from the server's `state`, `inForce` and `effectiveTo` only (the shared
 * `approvalVersionStateOf`, page 57 F1): nothing is compared with the clock in the browser.
 */
export function budgetStateOf(budget: Pick<UncertaintyBudgetView, 'state' | 'inForce' | 'effectiveTo'>): BudgetState {
  const state = approvalVersionStateOf(budget);
  if (state === 'waiting') return 'proposed';
  // a budget is never retired; the shared helper's word for it maps to an ended budget
  return state === 'retired' ? 'ended' : state;
}
