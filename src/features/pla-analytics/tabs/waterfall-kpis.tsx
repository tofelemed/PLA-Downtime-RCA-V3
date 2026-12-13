import { useLossStatement } from '@/api/v2/queries/loss-statement';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { Quantity } from '@/features/ux-kit/quantity';
import { EntityIcon } from '@/lib/icons';
import type { AnalyticsScope } from '../model/analytics-scope';
import { capacityGapLink, reconciliationLink, statementLink } from '../model/links';
import { statementQuery } from '../model/statement-page';
import { CLOSING, OPENING } from '../model/waterfall-help';

/**
 * The statement's shortfall and unaccounted loss beside the waterfall's ends (owner 13 Dec 2026: two more useful KPIs).
 * Plan ledger only: they are plan-basis figures and never sit beside a capacity waterfall (pla-sme invariant 1). The
 * figures are the server statement's own total for the same scope; the request is the statement page's, so it is shared.
 */
function StatementKpis({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const report = useLossStatement(statementQuery(scope), env.timezone);
  const total = report.data?.pages[0]?.data.total ?? null;
  return (
    <>
      <KpiCard
        label="Production shortfall"
        value={total ? <Quantity value={total.shortfall} uom={total.uom} /> : null}
        to={statementLink(scope)}
        icon={EntityIcon.downtime}
        iconTone="danger"
        caption="Planned minus actual good: the production to explain. Negative is overproduction."
        testId="waterfall-kpi-shortfall"
      />
      <KpiCard
        label="Unaccounted loss"
        value={total ? <Quantity value={total.unaccounted} uom={total.uom} /> : null}
        to={reconciliationLink(scope)}
        icon={EntityIcon.reconciliation}
        iconTone="warning"
        caption="Shortfall no cause explains yet. Negative is over-accounted."
        testId="waterfall-kpi-unaccounted"
      />
    </>
  );
}

/**
 * The Overview's KPI row (owner P01: label, icon, value; the meaning on hover; the whole card opens the rows behind it):
 * where the waterfall starts and ends, then, on the plan ledger, the statement's shortfall and unaccounted loss.
 */
export function WaterfallKpis({ data, scope }: { data: ScopeWaterfallView; scope: AnalyticsScope }) {
  const plan = scope.ledger === 'plan';
  const opening = OPENING[plan ? 'plan' : 'capacity'];
  return (
    <KpiCardGrid columns={4} testId="waterfall-kpis">
      <KpiCard label={opening.term} value={<Quantity value={data.opening} uom={data.uom} />} to={plan ? statementLink(scope) : capacityGapLink(scope)} icon={EntityIcon.plan} caption={opening.text} testId="waterfall-total-opening" />
      <KpiCard label={CLOSING.term} value={<Quantity value={data.closing} uom={data.uom} />} to={statementLink(scope)} icon={EntityIcon.plant} caption={CLOSING.text} testId="waterfall-total-closing" />
      {plan && <StatementKpis scope={scope} />}
    </KpiCardGrid>
  );
}
