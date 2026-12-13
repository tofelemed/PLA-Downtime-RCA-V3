import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import type { AnalyticsScope } from '../model/analytics-scope';
import { unitMetricOf, valuationChoice } from '../model/valuation-card';
import { EconomicValueCard } from '../valuation/economic-value-card';
import { UnitValueCard } from '../valuation/unit-value-card';

/**
 * Loss valuation (page 7; owner 13 Dec 2026, CPA standard): the filter row's view (`?valuation=`, Contribution margin by
 * default) picks the card — the units on a cost view, the components on the economic view; one view at a time, never
 * summed (pla-sme invariant 8). Money roles only: the route is gated for operators.
 */
export function LossValuationPage({ scope }: { scope: AnalyticsScope }) {
  const [params] = useLatestSearchParams();
  const { declared: isDeclared } = useScopeDeclared(scope.unitIds);
  const choice = valuationChoice(params.get('valuation'));
  return (
    <div className="space-y-4" data-testid="pla-valuation">
      {choice === 'economic_impact' ? <EconomicValueCard scope={scope} isDeclared={isDeclared} /> : <UnitValueCard scope={scope} metric={unitMetricOf(choice)} isDeclared={isDeclared} />}
    </div>
  );
}
