import { useNavigate } from 'react-router-dom';
import { useReconciliationStatus } from '@/api/v2/queries/pla-analytics';
import type { ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import { GRID_WORKFLOW_LABELS, RECONCILIATION_AGE_LABELS, RESIDUAL_LABELS } from '@/features/ux-kit/labels';
import { plural } from '@/features/ux-kit/format/plural';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { cn } from '@/lib/utils';
import { AnalyticsCard } from '../components/analytics-card';
import { statusQuery, type AnalyticsScope } from '../model/analytics-scope';
import { withPeriodList } from '../model/period-list';
import { escalatedNotice, uncoveredNotice } from '../model/reconciliation-kpis';
import { statusCardHelp } from '../model/reconciliation-help';
import { CountTable, type CountTableRow } from './count-table';
import { OverdueCard } from './overdue-card';
import { ReconciliationKpis } from './reconciliation-kpis';

const TITLE = 'Reconciliation status and age';

/** Workflow, plan-ledger balance and age of the periods not approved: the server's counts, one table each. */
function StatusTables({ data }: { data: ReconciliationStatusView }) {
  const navigate = useNavigate();
  const [search] = useLatestSearchParams();
  const { number } = useNumberFormat();
  const open = (key: string) => navigate(withPeriodList(search, key));
  const rowLabel = (row: CountTableRow) => `List the ${plural(row.count, 'period', 'periods', number)}: ${row.text}`;
  const workflow = data.workflow.map((w) => ({ key: w.state, label: <WorkflowBadge state={w.state} />, text: GRID_WORKFLOW_LABELS[w.state], count: w.periods }));
  const residual = data.residual.map((r) => ({ key: r.state, label: <ResidualBadge state={r.state} />, text: RESIDUAL_LABELS[r.state], count: r.periods }));
  const ages = data.ages.map((a) => {
    const text = RECONCILIATION_AGE_LABELS[a.key] ?? a.label;
    return { key: a.key, label: text, text, count: a.periods };
  });
  return (
    <div className="space-y-4" data-testid="reconciliation-status" data-overdue={data.overdueCount}>
      <CountTable title="Workflow" countHeader="Periods" rows={workflow} testId="workflow-count" onOpen={open} rowLabel={rowLabel} />
      <CountTable title="Plan-ledger balance" countHeader="Periods" rows={residual} testId="residual-count" onOpen={open} rowLabel={rowLabel} />
      <CountTable title="Age (not approved)" countHeader="Periods" rows={ages} testId="age-count" />
    </div>
  );
}

/** The status card's "?" and its one "!" (the periods no plan covers, the escalations); none before the data. */
function useCardParts(data: ReconciliationStatusView | undefined) {
  const { number } = useNumberFormat();
  if (!data) return { help: undefined, notices: undefined };
  return { help: statusCardHelp(data, number), notices: [uncoveredNotice(data.uncoveredPeriods, number), escalatedNotice(data.rejectionEscalated, number)] };
}

/**
 * Reconciliation status and age (AN02), owner 13 Dec 2026: the KPI row, then a bento — the counts per workflow state,
 * plan-ledger balance and age (a non-zero workflow or balance row opens the cross-plan list of its periods, UX D-6)
 * beside the overdue periods. The counts are of the periods a plan or declared target covers; those left out and the
 * escalations are the card's one "!". Shared with the Reports "Reconciliation" view (page 40 ruling 24).
 */
export function ReconciliationTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useReconciliationStatus(statusQuery(scope), env.timezone);
  const data = query.data?.data;
  const { help, notices } = useCardParts(data);
  const counted = data && data.periods > 0 ? data : null;
  return (
    <div className="space-y-4">
      {counted && <ReconciliationKpis scope={scope} data={counted} />}
      <div className={cn('grid gap-4', counted && 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]')} data-testid="reconciliation-bento">
        <AnalyticsCard
          title={TITLE}
          testId="pla-reconciliation"
          query={query}
          response={query.data}
          approvedOnly={scope.approvedOnly}
          isEmpty={data?.periods === 0}
          emptyText="No production periods in this scope."
          help={help}
          notices={notices}
          titleHidden
          sharedNote
          splitHead
        >
          {data && <StatusTables data={data} />}
        </AnalyticsCard>
        {counted && <OverdueCard data={counted} scope={scope} />}
      </div>
    </div>
  );
}
