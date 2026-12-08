import { lazy, Suspense, useState } from 'react';
import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { LossTable } from '../components/loss-table';
import { ScopePlantTotalNote } from '../components/scope-plant-total-note';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { lossTreeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { scopeForMoneyAccess } from '../model/money-access';
import { inSentence, LOSS_BREAKDOWN_EYEBROW, LOSS_GROUP_LABELS, shownMetricLabel } from '../model/display';
import { lossLinesNote, lossGroupLink, noLinkReason } from '../model/links';
import { REPORTING_CURRENCY, usdOrNotValued } from '@/features/ux-kit/format/money-format';

/** What the total and the shares cover, and why it is not the statement's figure (pla-sme §3.10, SME check D4). */
const TREE_TOTALS = {
  heading: 'Totals and shares',
  text: 'Share and Cumulative are of the total of all groups in the chosen unit or currency. The total is the sum of these loss lines; it is not the Accounting statement’s gross attributed loss, which is taken after each period’s decisions. A row opens the records behind it; rows of manual lines with no event, impact rows and "Not coded" have no list of their own. The stops of this scope: "Downtime stops ↗" at the end of the band.',
};

const LossTreemap = lazy(() => import('../charts/loss-treemap').then((m) => ({ default: m.LossTreemap })));

export interface LossTreeTabProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * Loss tree (AN02): the shown runs' loss lines per reason, impact, OEE component, kind or unit, as lost
 * quantity or one valuation view (policy default, economic impact, margin, standard cost, operational cost — never added together), largest
 * first with the cumulative share; grouping and metric (filter bar) go to the server (`groupBy`, `metric`).
 */
export function LossTreeTab({ scope: shown }: LossTreeTabProps) {
  const env = useEventHubEnv();
  const scope = scopeForMoneyAccess(shown, useCapabilities().canViewMoney);
  const query = useLossTree(lossTreeQuery(scope), env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard
      title={`${shownMetricLabel(scope.lossMetric, data)} by ${inSentence(LOSS_GROUP_LABELS[scope.lossGroupBy])}`}
      testId="pla-loss-tree"
      query={query}
      response={query.data}
      isEmpty={data !== undefined && data.groups.length === 0}
      emptyText="No loss lines in this window."
      info={lossLinesNote(scope.approvedOnly)}
      approvedOnly={scope.approvedOnly}
      titleHidden
      help={{ eyebrow: LOSS_BREAKDOWN_EYEBROW, title: 'About the loss tree', sections: [TREE_TOTALS] }}
    >
      {data && <LossTreeBody data={data} scope={scope} />}
    </AnalyticsCard>
  );
}

function LossTreeBody({ data, scope }: { data: LossTreeView; scope: AnalyticsScope }) {
  // value: US dollars and the not-valued lines only; a legacy currency is never offered (owner decision 9)
  const units = (data.metric === 'qty' ? data.totals : usdOrNotValued(data.totals, (t) => t.unit)).map((t) => t.unit);
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const fallback = units.includes(REPORTING_CURRENCY) ? REPORTING_CURRENCY : (units[0] ?? null);
  const unit = chosen !== undefined && units.includes(chosen) ? chosen : fallback;
  const groups = data.groups.filter((g) => g.unit === unit);
  return (
    <div className="space-y-2" data-testid="loss-tree" data-group-by={data.groupBy} data-metric={data.metric}>
      {units.length > 1 && (
        <div className="flex gap-2 text-sm" role="radiogroup" aria-label="Unit or currency">
          {units.map((u) => (
            <label key={u ?? '-'} className="flex items-center gap-1">
              <input type="radio" name="loss-unit" checked={u === unit} onChange={() => setChosen(u)} />
              {u ?? (data.metric === 'qty' ? 'unknown unit' : 'Not valued')}
            </label>
          ))}
        </div>
      )}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LossTreemap groups={groups} unit={unit} linkOf={(group) => lossGroupLink(scope, data.groupBy, group)} />
      </Suspense>
      <ScopePlantTotalNote plantTotal={data.plantTotal} />
      <LossTable groups={groups} total={data.totals.find((t) => t.unit === unit)} metric={data.metric} groupTitle={LOSS_GROUP_LABELS[data.groupBy]} testId="loss-table" rowLink={(group) => lossGroupLink(scope, data.groupBy, group)} noLinkReason={(group) => noLinkReason(data.groupBy, group)} />
    </div>
  );
}
