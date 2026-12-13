import { useToleranceInForce, useUncertaintyBudgets } from '@/api/v2/queries/uncertainty-budgets';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout/section';
import { budgetsHelp } from '../model/budget-help';
import { BudgetCard } from './budget-card';
import { ToleranceLine } from './tolerance-line';

export interface UnitBudgetsProps {
  unitId: string;
  timezone: string;
}

/**
 * "Uncertainty budgets" (page 38, reshaped 13 Dec 2026): the unit's tolerance in force, then each budget as a compact
 * block separated by a rule, keeping the anchor the approvals inbox links to. The "?" holds the formulas only.
 */
export function UnitBudgets({ unitId, timezone }: UnitBudgetsProps) {
  const budgets = useUncertaintyBudgets(unitId);
  const tolerance = useToleranceInForce(unitId);
  const items = budgets.data?.items ?? [];
  const adoptedId = tolerance.data?.uncertaintyBudgetId ?? null;
  return (
    <Section framed title="Uncertainty budgets" help={budgetsHelp()} attributes={{ 'data-testid': 'budget-section' }}>
      <div className="space-y-3">
        <ToleranceLine query={tolerance} timezone={timezone} unitId={unitId} />
        <DataState state={dataStateOf(budgets)} error={budgets.error} onRetry={() => void budgets.refetch()}>
          {items.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground" data-testid="budget-empty">
              No uncertainty budget for this unit
            </p>
          )}
          <div className="divide-y divide-border-subtle" data-testid="budget-list">
            {items.map((budget) => (
              <div key={budget.id} id={`uncertainty-budget-${budget.id}`} className="scroll-mt-24 py-3 first:pt-0 last:pb-0" data-highlight-label="the uncertainty budget">
                <BudgetCard budget={budget} timezone={timezone} adopted={budget.id === adoptedId} />
              </div>
            ))}
          </div>
        </DataState>
      </div>
    </Section>
  );
}
