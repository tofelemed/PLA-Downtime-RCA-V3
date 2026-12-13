import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { AnalyticsCard } from '../components/analytics-card';
import { LossBreakdownFields } from '../components/loss-breakdown-fields';
import { LossParetoBody } from '../components/loss-pareto-body';
import { LossUnitSelect } from '../components/loss-unit-select';
import { ViewFields } from '../components/view-slots';
import { useLossUnit, type LossUnitChoice } from '../hooks/use-loss-unit';
import { lossTreeQuery, type AnalyticsScope } from '../model/analytics-scope';
import type { CardNoticeEntry } from '../model/card-notice';
import { plantTotalNotice, type UnitCodes } from '../model/plant-total-text';
import { shownMetricLabel, truncationText } from '../model/display';

const TOP = 10;

export interface OpportunitiesTabProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * The card's notices, one "!" (owner 13 Dec 2026): the plant total's units, the groups left out (pla-sme invariant 12)
 * and, while US dollars show, the lines with no value (invariant 20).
 */
function opportunityNotices(data: LossTreeView | undefined, choice: LossUnitChoice, units: UnitCodes): CardNoticeEntry[] {
  if (!data) return [];
  const unvalued = choice.unit === REPORTING_CURRENCY && choice.units.includes(null);
  return [
    plantTotalNotice(data.plantTotal, units),
    data.truncated > 0 && { text: truncationText(data.truncated), testId: 'opportunity-truncated' },
    unvalued && { text: 'Some loss lines have no value: choose “Not valued” to list them.', testId: 'opportunity-unvalued' },
  ];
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
    <>
      <ViewFields>
        <LossBreakdownFields breakdown="opportunities" scope={scope} onChange={onChange} />
        <LossUnitSelect choice={choice} metric={data?.metric ?? 'margin'} />
      </ViewFields>
      <AnalyticsCard
        title={`Top ${TOP} opportunities · ${viewLabel}`}
        testId="pla-opportunities"
        query={query}
        response={query.data}
        isEmpty={data !== undefined && data.groups.length === 0}
        emptyText="No loss lines in this window."
        approvedOnly={scope.approvedOnly}
        titleHidden
        splitHead
        notices={opportunityNotices(data, choice, env.units)}
      >
        {data && (
          <div data-testid="opportunities" data-metric={data.metric}>
            <div data-testid="opportunity-currency" data-currency={choice.unit ?? ''} data-status={data.totals.find((total) => total.unit === choice.unit)?.status}>
              <LossParetoBody data={data} scope={scope} unit={choice.unit} groupTitle={`Reason (top ${TOP})`} viewLabel={viewLabel} testId="opportunity-table" />
            </div>
          </div>
        )}
      </AnalyticsCard>
    </>
  );
}
