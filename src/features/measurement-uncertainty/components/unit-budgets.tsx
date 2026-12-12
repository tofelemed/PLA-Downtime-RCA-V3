import { useToleranceInForce, useUncertaintyBudgets } from '@/api/v2/queries/uncertainty-budgets';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout/section';
import { ActionIcon } from '@/lib/icons';
import { budgetsHelp } from '../model/budget-help';
import { BudgetCard } from './budget-card';
import { ToleranceLine } from './tolerance-line';

export interface UnitBudgetsProps {
  unitId: string;
  timezone: string;
  /** writers only, while the new budget card is closed: opens it (absent: no "New budget") */
  onNew?: () => void;
}

function Empty() {
  return (
    <div className="py-6 text-center" data-testid="budget-empty">
      <p className="font-medium">No uncertainty budget for this unit</p>
      <p className="text-sm text-muted-foreground">An approved budget becomes the unit&apos;s absolute tolerance only when someone adopts it.</p>
    </div>
  );
}

/**
 * "Uncertainty budgets" (page 38 rulings 4, 5, 17, 24): the unit's tolerance in force, then each budget as a block
 * separated by a rule, keeping the anchor the approvals inbox links to. "New budget" is the card's one primary.
 */
export function UnitBudgets({ unitId, timezone, onNew }: UnitBudgetsProps) {
  const budgets = useUncertaintyBudgets(unitId);
  const tolerance = useToleranceInForce(unitId);
  const items = budgets.data?.items ?? [];
  const adoptedId = tolerance.data?.uncertaintyBudgetId ?? null;
  const add = onNew && (
    <Button size="sm" onClick={onNew} data-testid="budget-new">
      <ActionIcon.add aria-hidden="true" className="h-4 w-4" />
      New budget
    </Button>
  );
  return (
    <Section framed title="Uncertainty budgets" actions={add} help={budgetsHelp()} attributes={{ 'data-testid': 'budget-section' }}>
      <div className="space-y-3">
        <ToleranceLine query={tolerance} timezone={timezone} unitId={unitId} />
        <DataState state={dataStateOf(budgets)} error={budgets.error} onRetry={() => void budgets.refetch()}>
          {items.length === 0 && <Empty />}
          <div className="divide-y" data-testid="budget-list">
            {items.map((budget) => (
              <div key={budget.id} id={`uncertainty-budget-${budget.id}`} className="scroll-mt-24 py-4 first:pt-0 last:pb-0" data-highlight-label="the uncertainty budget">
                <BudgetCard budget={budget} timezone={timezone} adopted={budget.id === adoptedId} />
              </div>
            ))}
          </div>
        </DataState>
      </div>
    </Section>
  );
}
