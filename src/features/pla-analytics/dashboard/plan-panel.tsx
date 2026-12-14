import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { snapshotNoteText } from '../model/snapshot-basis';
import { CardLink } from './card-link';
import { plaHref } from './dashboard-links';
import { approvedEmptyText } from './kpi-unavailable';
import { defaultUom, totalsByUom } from './plan-tile-model';
import { planPanelHelp } from './plan-panel-help';
import { PlanTrendChart } from './plan-trend-chart';
import { UomPicker } from './uom-picker';
import { usePlanTotals } from './use-overview-cards';

const NO_PLAN_TEXT = 'No planned production in this window.';

/** The unit of measure shown (quantities of different units are never added). */
function usePickedTotal(scope: AnalyticsScope) {
  const plan = usePlanTotals(scope);
  const totals = totalsByUom(plan.query.data?.data.totals ?? []);
  const uoms = totals.map((row) => row.uom ?? '');
  const [picked, setPicked] = useState<string | null>(null);
  const uom = picked !== null && uoms.includes(picked) ? picked : (defaultUom(totals) ?? '');
  return { ...plan, uoms, uom, setPicked, total: totals.find((row) => row.uom === uom) };
}

/**
 * Plan vs production (owner P01 D1): the Overview's one trend — actual, explained and not explained per step of the
 * header window. The "?" holds the formula; the "!" says once that totals are incomplete; no rows of text.
 */
export function PlanPanel({ scope }: { scope: AnalyticsScope }) {
  const { canViewOperations } = useCapabilities();
  const { digits } = useCalendarPreference();
  const { query, uoms, uom, setPicked, total, buckets } = usePickedTotal(scope);
  const incomplete = snapshotNoteText(query.data, { approvedOnly: true, digits });
  const aside = incomplete ? <WarnGlyph text={`Totals are incomplete: ${incomplete}`} testId="plan-incomplete" /> : undefined;
  const filters = <UomPicker uoms={uoms} value={uom} onChange={setPicked} />;
  const actions = canViewOperations ? <CardLink to={plaHref(scope, '/pla-analytics/losses')} label="Production loss analysis" testId="dashboard-plan-link" /> : undefined;
  return (
    <Section framed title="Plan vs production" notices={aside} filters={filters} actions={actions} help={planPanelHelp(total, digits)} className="overflow-x-clip">
      <div data-testid="dashboard-plan">
        {query.isLoading ? (
          <Skeleton className={CHART_PLOT_CLASS} />
        ) : (
          <DataState state={dataStateOf(query, { isEmpty: !total })} error={query.error} onRetry={() => query.refetch()} detail={approvedEmptyText(query.data, NO_PLAN_TEXT)}>
            <PlanTrendChart scope={scope} buckets={buckets} uom={uom} />
          </DataState>
        )}
      </div>
    </Section>
  );
}
