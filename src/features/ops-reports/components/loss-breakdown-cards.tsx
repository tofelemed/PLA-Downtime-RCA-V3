import { useLossTree, type LossTreeQuery } from '@/api/v2/queries/pla-analytics';
import type { LossTreeGroupBy, LossTreeView } from '@/api/v2/types/pla-analytics';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { LossTable } from '@/features/pla-analytics/components/loss-table';
import { reportEmptyText } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import { lossTreeQuery, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { LOSS_GROUP_LABELS } from '@/features/pla-analytics/model/display';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';

export interface LossBreakdownProps {
  scope: AnalyticsScope;
  groupBy: LossTreeGroupBy;
  /** card title without the metric, e.g. "Top 5 losses" */
  title: string;
  testId: string;
  /** largest groups only (server `limit`); absent = every group */
  limit?: number;
  /** loss kinds to include (server `kinds`); absent = every kind of the tree */
  kinds?: LossTreeQuery['kinds'];
}

/**
 * The unit a breakdown is shown in: for value US dollars, else the not-valued lines (no currency) so a window before
 * valuation shows them with their reasons (owner decision 9; a legacy currency never); for quantity the first unit.
 */
function shownUnit(data: LossTreeView | undefined, metric: 'qty' | 'value'): string | null {
  const units = data?.totals.map((t) => t.unit) ?? [];
  if (metric === 'qty') return units[0] ?? null;
  return units.includes(REPORTING_CURRENCY) || !units.includes(null) ? REPORTING_CURRENCY : null;
}

/** The plan-ledger loss lines by one grouping, in quantity or in the default valuation: one server read each. */
function LossBreakdown({ metric, ...props }: LossBreakdownProps & { metric: 'qty' | 'value' }) {
  const env = useEventHubEnv();
  const options = { groupBy: props.groupBy, metric, limit: props.limit };
  const base = lossTreeQuery({ ...props.scope, ledger: 'plan' }, options);
  const query = useLossTree(props.kinds ? { ...base, kinds: props.kinds } : base, env.timezone);
  const data = query.data?.data;
  const unit = shownUnit(data, metric);
  const testId = `${props.testId}-${metric}`;
  return (
    <AnalyticsCard title={`${props.title} (${metric === 'qty' ? 'quantity' : 'value'})`} testId={testId} query={query} response={query.data} approvedOnly={props.scope.approvedOnly} isEmpty={data !== undefined && data.groups.length === 0} emptyText={reportEmptyText(props.scope.approvedOnly, query.data, 'No loss lines on these dates.')} info={OPS_REPORT_HELP.lossBreakdown.shows} help={ruleHelpOf(OPS_REPORT_HELP.lossBreakdown)}>
      {data && <LossTable groups={data.groups.filter((g) => g.unit === unit)} total={data.totals.find((t) => t.unit === unit)} metric={data.metric} groupTitle={LOSS_GROUP_LABELS[props.groupBy]} testId={`${testId}-table`} />}
    </AnalyticsCard>
  );
}

/** Losses against the plan by quantity and — for roles that see money — by value, side by side (R1, R3). */
export function LossBreakdownCards(props: LossBreakdownProps) {
  const { canViewMoney } = useCapabilities();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <LossBreakdown {...props} metric="qty" />
      {canViewMoney && <LossBreakdown {...props} metric="value" />}
    </div>
  );
}
