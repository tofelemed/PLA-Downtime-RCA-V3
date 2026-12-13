import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { budgetInstant } from '../model/budget-dates';
import { useBudgetDateContext } from './use-budget-date-context';
import { BudgetActions } from './budget-actions';
import { DecisionLine, EvidenceLine } from './budget-lines';
import { BudgetResult } from './budget-result';
import { BudgetStateBadge } from './budget-state-badge';
import { ComponentsTable } from './components-table';

/** "From 13 Oct 02:30", or "13 Oct 02:30 – 2 Nov 10:00" for an ended budget. */
function EffectiveSpan({ budget, timezone }: { budget: UncertaintyBudgetView; timezone: string }) {
  const ctx = useBudgetDateContext(timezone);
  const from = budgetInstant(budget.effectiveFrom, ctx);
  const text = budget.effectiveTo ? `${from} – ${budgetInstant(budget.effectiveTo, ctx)}` : `From ${from}`;
  return <span className="text-sm text-muted-foreground" data-testid="budget-span">{text}</span>;
}

export interface BudgetCardProps {
  budget: UncertaintyBudgetView;
  timezone: string;
  /** the unit's tolerance in force names this budget (page 38 ruling 24) */
  adopted: boolean;
}

/**
 * One budget, a compact block of the card with no frame of its own (page 38 rulings 5–11, reshaped 13 Dec 2026): the
 * boundary and its badges in one row, the result beside the components table, evidence and decision lines, the note
 * and the steps.
 */
export function BudgetCard({ budget, timezone, adopted }: BudgetCardProps) {
  return (
    <article className="space-y-2" data-testid="budget-card" data-state={budget.state} data-in-force={budget.inForce}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-sm font-semibold">{budget.boundary}</h3>
        <BudgetStateBadge budget={budget} />
        {adopted && <StatusBadge tone="neutral" data-testid="budget-adopted-badge">Adopted as tolerance</StatusBadge>}
        {budget.reviewOverdue && budget.state === 'approved' && (
          <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="budget-review-overdue">Review overdue</StatusBadge>
        )}
        <EffectiveSpan budget={budget} timezone={timezone} />
      </header>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <BudgetResult combinedStandardUncertainty={budget.combinedStandardUncertainty} expandedUncertainty={budget.expandedUncertainty} coverageFactor={budget.coverageFactor} covarianceTerm={budget.covarianceTerm} uom={budget.uom} />
        <ComponentsTable contributions={budget.contributions} inputs={budget.components} uom={budget.uom} correlations={budget.correlations} />
      </div>
      <EvidenceLine budget={budget} timezone={timezone} />
      <DecisionLine budget={budget} timezone={timezone} />
      {budget.notes && <p className="text-sm">{budget.notes}</p>}
      <BudgetActions budget={budget} adopted={adopted} />
    </article>
  );
}
