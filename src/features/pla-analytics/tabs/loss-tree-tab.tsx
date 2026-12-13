import { Link } from 'react-router-dom';
import { useLossTree } from '@/api/v2/queries/pla-analytics';
import { Button } from '@/features/ux-kit/controls/button';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { LossBreakdownFields } from '../components/loss-breakdown-fields';
import { LossParetoBody } from '../components/loss-pareto-body';
import { LossUnitSelect } from '../components/loss-unit-select';
import { ViewAction, ViewFields } from '../components/view-slots';
import type { CardNotice } from '../model/card-notice';
import { plantTotalNotice } from '../model/plant-total-text';
import { useLossUnit } from '../hooks/use-loss-unit';
import { lossTreeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { inSentence, LOSS_BREAKDOWN_EYEBROW, LOSS_GROUP_LABELS } from '../model/display';
import { downtimeLink } from '../model/links';

/** The "?" (owner P01 D4): the shares' formula and why the total is not the statement's gross (pla-sme §3.10, SME check D4). */
const TREE_HELP: CardHelpContent = {
  eyebrow: LOSS_BREAKDOWN_EYEBROW,
  title: 'About the loss tree',
  sections: [
    { heading: 'Formula', lines: ['Share = group ÷ total of all groups', 'Cumulative = running sum of the shares, largest first'] },
    { heading: 'Total', text: 'The sum of these loss lines, not the Accounting statement’s gross attributed loss (taken after each period’s decisions).' },
  ],
};

export interface LossTreeTabProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * Loss tree (AN02): the shown runs' lost quantity per reason, impact, OEE component, kind or unit, largest first with the
 * cumulative share, as Pareto bars and the table of every group; the grouping goes to the server. Money is Top
 * opportunities' (owner 13 Dec 2026: no repeated reason table), so the tree is quantity for every role. The grouping, the
 * unit (when several) and "Downtime stops" sit in the page's filter row (round 2); the card head keeps Provisional, "?", "!".
 */
export function LossTreeTab({ scope: shown, onChange }: LossTreeTabProps) {
  const env = useEventHubEnv();
  const scope: AnalyticsScope = { ...shown, lossMetric: 'qty' };
  const query = useLossTree(lossTreeQuery(scope), env.timezone);
  const data = query.data?.data;
  const choice = useLossUnit(data);
  return (
    <>
      <ViewFields>
        <LossBreakdownFields breakdown="tree" scope={scope} onChange={onChange} />
        <LossUnitSelect choice={choice} metric="qty" />
      </ViewFields>
      <ViewAction>
        <Button asChild size="sm">
          <Link to={downtimeLink(scope)} data-testid="loss-tree-downtime">
            Downtime stops
          </Link>
        </Button>
      </ViewAction>
      <LossTreeCard scope={scope} query={query} unit={choice.unit} plantTotal={plantTotalNotice(data?.plantTotal, env.units)} />
    </>
  );
}

interface LossTreeCardProps {
  scope: AnalyticsScope;
  query: ReturnType<typeof useLossTree>;
  /** the unit shown (one at a time, pla-sme invariant 13) */
  unit: string | null;
  plantTotal: CardNotice | null;
}

/** The tree's card: Provisional at the start of its slim head, the "?" and the one "!" at the end, then bars and table. */
function LossTreeCard({ scope, query, unit, plantTotal }: LossTreeCardProps) {
  const data = query.data?.data;
  return (
    <AnalyticsCard
      title={`Lost quantity by ${inSentence(LOSS_GROUP_LABELS[scope.lossGroupBy])}`}
      testId="pla-loss-tree"
      query={query}
      response={query.data}
      isEmpty={data !== undefined && data.groups.length === 0}
      emptyText="No loss lines in this window."
      approvedOnly={scope.approvedOnly}
      titleHidden
      splitHead
      help={TREE_HELP}
      notices={[plantTotal]}
    >
      {data && (
        <div data-testid="loss-tree" data-group-by={data.groupBy} data-metric={data.metric}>
          <LossParetoBody data={data} scope={scope} unit={unit} groupTitle={LOSS_GROUP_LABELS[data.groupBy]} testId="loss-table" />
        </div>
      )}
    </AnalyticsCard>
  );
}
