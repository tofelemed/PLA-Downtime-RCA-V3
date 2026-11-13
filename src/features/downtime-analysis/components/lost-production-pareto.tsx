import { useState } from 'react';
import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { LossTable } from '@/features/pla-analytics/components/loss-table';
import { shownMetricLabel, truncationText } from '@/features/pla-analytics/model/display';
import { noLinkReason } from '@/features/pla-analytics/model/links';
import { useCausesBasis } from '../hooks/use-causes-basis';
import type { DowntimeFilters } from '../model/downtime-filters';
import { lostProductionLink } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { lostProductionHelp } from '../model/lost-production-help';
import { LOST_PRODUCTION_METRICS, lostProductionQuery, type LostProductionMetric } from '../model/lost-production';
import { ReportCard } from './report-card';

const METRIC_TEXT: Record<LostProductionMetric, string> = { qty: 'Lost quantity', value: 'Lost value' };

/**
 * A declared plant with no declared availability loss in the window (page 15 ruling 17, screenshot check F3): its lines
 * come from the production loss events the OT system declares, never from stops, so an empty card is a fact of the window.
 */
const DECLARED_EMPTY = 'No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count.';

function MeasureToggle({ metric, onChange }: { metric: LostProductionMetric; onChange: (metric: LostProductionMetric) => void }) {
  return (
    <ToggleGroup type="single" size="sm" value={metric} onValueChange={(value) => value && onChange(value as LostProductionMetric)} aria-label="Measure">
      {LOST_PRODUCTION_METRICS.map((m) => (
        <ToggleGroupItem key={m} value={m} data-testid={`lost-production-${m}`}>
          {METRIC_TEXT[m]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * FE-08 (page 15 rulings 5, 7–9, 14–18): what the stops cost in production — availability losses of the ledger per
 * reason, as quantity (per unit of measure) or value (per currency, never converted here); the server ranks them and
 * gives the cumulative share. Values without an approved price stay empty, never 0. The title is for screen readers
 * (the views row names it); one status badge, one note without the calendar clause, one help button.
 */
export function LostProductionPareto({ filters }: { filters: DowntimeFilters }) {
  const env = useEventHubEnv();
  const [chosen, setMetric] = useState<LostProductionMetric>('qty');
  // QA re-test N1: no money for operators — the Lost value view is not offered (the server refuses it too)
  const { canViewMoney } = useCapabilities();
  const metric: LostProductionMetric = canViewMoney ? chosen : 'qty';
  const { isDeclared } = useLossAccountingMode(filters.unitIds[0]);
  const query = useLossTree(lostProductionQuery(filters, metric), env.timezone);
  const data = query.data?.data;
  const basis = useCausesBasis(query.data, filters.approvedOnly, 'Plan ledger');
  return (
    <ReportCard
      title="Lost production by stop reason"
      titleHidden
      testId="lost-production"
      approvedOnly={filters.approvedOnly}
      query={query}
      response={query.data}
      isEmpty={data !== undefined && data.groups.length === 0}
      emptyText={noPeriodText(query.data, isDeclared ? DECLARED_EMPTY : 'No availability losses in this scope.')}
      incompleteExtra={null}
      help={lostProductionHelp({ declared: isDeclared, basis })}
      actions={canViewMoney && <MeasureToggle metric={metric} onChange={setMetric} />}
    >
      {data && <LostProductionBody data={data} filters={filters} declared={isDeclared} />}
    </ReportCard>
  );
}

/**
 * QA N2: a value view shows the table of the header's display currency only (USD by default); when the
 * scope has no amount in that currency, every currency's table is shown. Quantities: one per unit of measure.
 */
function shownTotals(data: LossTreeView, currency: string): LossTreeView['totals'] {
  if (data.metric === 'qty') return data.totals;
  const inCurrency = data.totals.filter((total) => total.unit === currency);
  return inCurrency.length > 0 ? inCurrency : data.totals;
}

/**
 * One ranked table per unit of measure or currency (amounts in different units are never added). A reason opens its
 * stops, "Not coded" opens "To code", manual lines say why they open nothing (ruling 14); Lost value names its view
 * (ruling 15); the groups the 20-row limit leaves out are said under the tables (ruling 16).
 */
export function LostProductionBody({ data, filters, declared = false }: { data: LossTreeView; filters: DowntimeFilters; declared?: boolean }) {
  const { currency } = useDisplayCurrency();
  const totals = shownTotals(data, currency);
  return (
    <div className="space-y-3">
      {totals.map((total) => (
        <div key={total.unit ?? '-'} className="space-y-1">
          {totals.length > 1 && <p className="text-sm font-medium">{total.unit ?? 'Unknown unit'}</p>}
          <LossTable
            groups={data.groups.filter((g) => g.unit === total.unit)}
            total={total}
            metric={data.metric}
            groupTitle="Reason"
            testId={`lost-production-table-${total.unit ?? 'none'}`}
            rowLink={(group) => lostProductionLink(filters, group, { declared })}
            noLinkReason={(group) => noLinkReason('reason', group)}
            viewLabel={data.metric === 'qty' ? undefined : shownMetricLabel('value', data)}
          />
        </div>
      ))}
      {data.truncated > 0 && <p className="text-xs text-muted-foreground">{truncationText(data.truncated)}</p>}
    </div>
  );
}
