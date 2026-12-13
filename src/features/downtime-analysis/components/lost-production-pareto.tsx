import { lazy, Suspense, useState } from 'react';
import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { LossTable } from '@/features/pla-analytics/components/loss-table';
import { LossUnitSelect } from '@/features/pla-analytics/components/loss-unit-select';
import { ViewFields } from '@/features/pla-analytics/components/view-slots';
import { useLossUnit } from '@/features/pla-analytics/hooks/use-loss-unit';
import { shownMetricLabel, truncationText } from '@/features/pla-analytics/model/display';
import { noLinkReason } from '@/features/pla-analytics/model/links';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { DigitSystem } from '@/lib/dates';
import { incompleteNotice, noticeLines } from '../model/causes-notices';
import type { DowntimeFilters } from '../model/downtime-filters';
import { lostProductionLink } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { lostProductionHelp } from '../model/lost-production-help';
import { LOST_PRODUCTION_METRICS, lostProductionQuery, type LostProductionMetric } from '../model/lost-production';
import { cardStatus } from './card-status';
import { ReportCard } from './report-card';

const LossParetoBars = lazy(() => import('@/features/pla-analytics/charts/loss-pareto-bars').then((module) => ({ default: module.LossParetoBars })));

const METRIC_TEXT: Record<LostProductionMetric, string> = { qty: 'Lost quantity', value: 'Lost value' };

/**
 * A declared plant with no declared availability loss in the window (page 15 ruling 17, screenshot check F3): its lines
 * come from the production loss events the OT system declares, never from stops, so an empty card is a fact of the window.
 */
const DECLARED_EMPTY = 'No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count.';

/** Lost quantity or Lost value, a field of the page's filter row (money roles only: the server refuses value to others). */
function MeasureSelect({ metric, onChange }: { metric: LostProductionMetric; onChange: (metric: LostProductionMetric) => void }) {
  return <BandSelect<LostProductionMetric> id="lost-production-metric" label="Measure" value={metric} options={LOST_PRODUCTION_METRICS} labelOf={(m) => METRIC_TEXT[m]} onChange={onChange} />;
}

/** The card's one "!": incomplete totals (no calendar clause) and the groups the 20-row limit leaves out. */
function lostProductionNotices(response: AnalyticsResponse<LossTreeView> | undefined, approvedOnly: boolean, digits: DigitSystem): string[] {
  const truncated = response?.data.truncated ?? 0;
  return noticeLines([incompleteNotice({ response, approvedOnly, digits, extra: null }), truncated > 0 ? truncationText(truncated) : null]);
}

/**
 * FE-08 (owner 13 Dec 2026, as the PLA loss tree): what the stops cost in production — availability losses of the ledger
 * per reason, as quantity or value (US dollars), one unit at a time; the server ranks them and gives the cumulative share.
 * The measure and the unit (when several) are fields of the page's filter row; the slim head holds Provisional, the
 * formula "?" and ONE "!" (incomplete totals, groups the 20-row limit leaves out). Unvalued lines stay empty, never 0.
 */
export function LostProductionPareto({ filters }: { filters: DowntimeFilters }) {
  const env = useEventHubEnv();
  const { digits } = useNumberFormat();
  const [chosen, setMetric] = useState<LostProductionMetric>('qty');
  // QA re-test N1: no money for operators — the Lost value view is not offered (the server refuses it too)
  const { canViewMoney } = useCapabilities();
  const metric: LostProductionMetric = canViewMoney ? chosen : 'qty';
  const { isDeclared } = useLossAccountingMode(filters.unitIds[0]);
  const query = useLossTree(lostProductionQuery(filters, metric), env.timezone);
  const data = query.data?.data;
  const choice = useLossUnit(data);
  return (
    <>
      <ViewFields>
        {canViewMoney && <MeasureSelect metric={metric} onChange={setMetric} />}
        <LossUnitSelect choice={choice} metric={data?.metric ?? 'qty'} />
      </ViewFields>
      <ReportCard
        title="Lost production by stop reason"
        titleHidden
        splitHead
        status={cardStatus(query.data, filters.approvedOnly)}
        help={lostProductionHelp(isDeclared)}
        notices={lostProductionNotices(query.data, filters.approvedOnly, digits)}
        testId="lost-production"
        query={query}
        response={query.data}
        isEmpty={data !== undefined && data.groups.length === 0}
        emptyText={noPeriodText(query.data, isDeclared ? DECLARED_EMPTY : 'No availability losses in this scope.')}
      >
        {data && <LostProductionBody data={data} filters={filters} unit={choice.unit} declared={isDeclared} />}
      </ReportCard>
    </>
  );
}

export interface LostProductionBodyProps {
  data: LossTreeView;
  filters: DowntimeFilters;
  /** the unit or currency shown (one at a time, pla-sme invariant 13; US dollars or the not-valued lines on a value view) */
  unit: string | null;
  declared?: boolean;
}

/**
 * The shown unit's figures: the ten largest reasons as the PLA loss tree's horizontal bars, then the table of every reason
 * (amount, share, cumulative, lines, the server total). A reason opens its stops, "Not coded" opens "To code", a manual
 * line says why it opens nothing (on hover of its name); Lost value names its view in the Amount heading.
 */
export function LostProductionBody({ data, filters, unit, declared = false }: LostProductionBodyProps) {
  const groups = data.groups.filter((group) => group.unit === unit);
  const linkOf = (group: (typeof groups)[number]) => lostProductionLink(filters, group, { declared });
  return (
    <div className="space-y-3">
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <LossParetoBars groups={groups} unit={unit} metric={data.metric} linkOf={linkOf} />
      </Suspense>
      <LossTable
        groups={groups}
        total={data.totals.find((total) => total.unit === unit)}
        metric={data.metric}
        groupTitle="Reason"
        testId={`lost-production-table-${unit ?? 'none'}`}
        rowLink={linkOf}
        noLinkReason={(group) => noLinkReason('reason', group)}
        viewLabel={data.metric === 'qty' ? undefined : shownMetricLabel('value', data)}
      />
    </div>
  );
}
