import { useLossStatement } from '@/api/v2/queries/loss-statement';
import type { ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { Quantity } from '@/features/ux-kit/quantity';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import type { AnalyticsScope } from '../model/analytics-scope';
import { withPeriodList } from '../model/period-list';
import { overdueAnchor, RECONCILIATION_KPI_CAPTIONS as CAPTIONS, unaccountedTrendLink } from '../model/reconciliation-kpis';
import { statementQuery } from '../model/statement-page';

/**
 * The statement's Unaccounted loss, signed, as the server states it (pla-sme invariant 5): the same request as the
 * Overview's and the statement's, so it is shared; it opens the per-day unaccounted trend of the same scope.
 */
function UnaccountedKpi({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const report = useLossStatement(statementQuery(scope), env.timezone);
  const total = report.data?.pages[0]?.data.total ?? null;
  const missing = report.isSuccess && total === null;
  return (
    <KpiCard
      label="Unaccounted loss"
      value={total ? <Quantity value={total.unaccounted} uom={total.uom} /> : null}
      to={unaccountedTrendLink(scope)}
      icon={EntityIcon.reconciliation}
      iconTone="warning"
      caption={missing ? `${CAPTIONS.unaccountedMissing} ${CAPTIONS.unaccounted}` : CAPTIONS.unaccounted}
      testId="reconciliation-kpi-unaccounted"
    />
  );
}

/**
 * The status view's KPI row (owner P01: label, icon and value; the meaning on hover; a card with rows opens them): the
 * statement's Unaccounted loss, then the server's period counts — counted, approved, overdue, waiting for data. A count
 * with no list of its own is a static card whose hover says so (pla-sme invariant 16).
 */
export function ReconciliationKpis({ scope, data }: { scope: AnalyticsScope; data: ReconciliationStatusView }) {
  const [search] = useLatestSearchParams();
  const { number } = useNumberFormat();
  const approved = data.workflow.find((entry) => entry.state === 'approved')?.periods ?? null;
  return (
    <KpiCardGrid testId="reconciliation-kpis">
      <UnaccountedKpi scope={scope} />
      <KpiCard label="Periods" value={number(data.periods)} icon={EntityIcon.periodAccounting} caption={CAPTIONS.periods} testId="reconciliation-kpi-periods" />
      <KpiCard
        label="Approved periods"
        value={approved === null ? null : number(approved)}
        to={approved ? withPeriodList(search, 'approved') : undefined}
        icon={EntityIcon.approvals}
        iconTone="info"
        caption={CAPTIONS.approved}
        testId="reconciliation-kpi-approved"
      />
      <KpiCard
        label="Overdue periods"
        value={number(data.overdueCount)}
        to={data.overdueCount > 0 ? overdueAnchor(`?${search.toString()}`) : undefined}
        icon={StatusIcon.time}
        iconTone="warning"
        caption={CAPTIONS.overdue}
        testId="reconciliation-kpi-overdue"
      />
      <KpiCard label="Waiting for data" value={number(data.waitingForData)} icon={StatusIcon.pending} caption={CAPTIONS.waiting} testId="reconciliation-kpi-waiting" />
    </KpiCardGrid>
  );
}
