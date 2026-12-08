import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import type { AnalyticsScope } from '../model/analytics-scope';
import { METRIC_LABELS } from '../model/display';
import { economicHelp } from '../model/economic-help';
import { economicComponentLink, unitMetricOf, valuationChoice, valuationViewLabel, valueUnitLink } from '../model/valuation-card';
import { lossValueHelp } from '../model/valuation-help';
import { EconomicBreakdownCard } from '../reports/economic-breakdown-card';
import { LossValueCard } from '../reports/loss-value-card';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * Loss valuation (page 7): the band's view (`?valuation=`, Contribution margin by default) and Ledger name the card, so its
 * title is read by screen readers only, in the band's words; one help button holds what the card shows and its data basis.
 */
export function LossValuationPage({ scope }: { scope: AnalyticsScope }) {
  const [params] = useLatestSearchParams();
  const { declared: isDeclared } = useScopeDeclared(scope.unitIds);
  const choice = valuationChoice(params.get('valuation'));
  const basis = { ledger: scope.ledger, isDeclared, approvedOnly: scope.approvedOnly };
  if (choice === 'economic_impact') {
    const { info, help } = economicHelp(basis);
    return (
      <div className="space-y-4" data-testid="pla-valuation">
        <EconomicBreakdownCard scope={scope} ledgerInTitle={false} titleHidden viewLabel={METRIC_LABELS.economic_impact} componentLink={economicComponentLink(scope)} info={info} help={help} />
      </div>
    );
  }
  const metric = unitMetricOf(choice);
  const { info, help } = lossValueHelp({ ...basis, metric });
  return (
    <div className="space-y-4" data-testid="pla-valuation">
      <LossValueCard scope={scope} metric={metric} ledgerInTitle={false} titleHidden viewLabel={valuationViewLabel(metric)} unitLink={valueUnitLink(scope)} info={info} help={help} />
    </div>
  );
}
