import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { AnalyticsCard } from '../components/analytics-card';
import { LossBreakdownFields } from '../components/loss-breakdown-fields';
import { LossParetoBody } from '../components/loss-pareto-body';
import { LossUnitSelect } from '../components/loss-unit-select';
import { ScopePlantTotalGlyph } from '../components/scope-plant-total-note';
import { useLossUnit, type LossUnitChoice } from '../hooks/use-loss-unit';
import { lossTreeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { shownMetricLabel, truncationText } from '../model/display';

const TOP = 10;

export interface OpportunitiesTabProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/** The card's "!" glyphs: the groups left out (pla-sme invariant 12) and, while US dollars show, the lines with no value (invariant 20). */
function OpportunityGlyphs({ data, choice }: { data: LossTreeView | undefined; choice: LossUnitChoice }) {
  if (!data) return null;
  const unvalued = choice.unit === REPORTING_CURRENCY && choice.units.includes(null);
  return (
    <>
      <ScopePlantTotalGlyph plantTotal={data.plantTotal} />
      {data.truncated > 0 && <WarnGlyph text={truncationText(data.truncated)} testId="opportunity-truncated" />}
      {unvalued && <WarnGlyph text="Some loss lines have no value: choose “Not valued” to list them." testId="opportunity-unvalued" />}
    </>
  );
}

/**
 * Top opportunities (AN02): the ten reasons with the largest loss value in US dollars (owner decision 9) for one
 * valuation view, never added to another (pla-sme invariant 8); money roles only. The money view of the loss breakdown:
 * the loss tree shows lost quantity, so no reason table is repeated (owner 13 Dec 2026). Lines without a price show as
 * not valued with the reason, never as 0.
 */
export function OpportunitiesTab({ scope, onChange }: OpportunitiesTabProps) {
  const env = useEventHubEnv();
  const query = useLossTree(lossTreeQuery(scope, { metric: scope.valueMetric, groupBy: 'reason', limit: TOP }), env.timezone);
  const data = query.data?.data;
  const choice = useLossUnit(data);
  const viewLabel = shownMetricLabel(scope.valueMetric, data);
  return (
    <AnalyticsCard
      title={`Top ${TOP} opportunities · ${viewLabel}`}
      testId="pla-opportunities"
      query={query}
      response={query.data}
      isEmpty={data !== undefined && data.groups.length === 0}
      emptyText="No loss lines in this window."
      approvedOnly={scope.approvedOnly}
      titleHidden
      marksFirst
      titleAside={<OpportunityGlyphs data={data} choice={choice} />}
      actions={
        <>
          <LossBreakdownFields breakdown="opportunities" scope={scope} onChange={onChange} />
          <LossUnitSelect choice={choice} metric={data?.metric ?? 'margin'} />
        </>
      }
    >
      {data && (
        <div data-testid="opportunities" data-metric={data.metric}>
          <div data-testid="opportunity-currency" data-currency={choice.unit ?? ''} data-status={data.totals.find((total) => total.unit === choice.unit)?.status}>
            <LossParetoBody data={data} scope={scope} unit={choice.unit} groupTitle={`Reason (top ${TOP})`} viewLabel={viewLabel} testId="opportunity-table" />
          </div>
        </div>
      )}
    </AnalyticsCard>
  );
}
