import { lazy, Suspense, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCausesBasis } from '../hooks/use-causes-basis';
import { breakdownLabel, originDrillNote, originStopsHref } from '../model/breakdown-label';
import type { DowntimeFilters } from '../model/downtime-filters';
import { noPeriodText } from '../model/empty-text';
import { barAction, paretoQuery, reasonCodeName, type DrillSelection } from '../model/reason-drill';
import { reasonCardTitle, reasonHelp } from '../model/reason-help';
import { MetricToggle } from './metric-toggle';
import { ProductBasisNote } from './product-basis-note';
import { ReasonLevelPath } from './reason-level-path';
import { ReasonTable } from './reason-table';
import { ReportCard } from './report-card';

const ParetoChart = lazy(() => import('./charts/pareto-chart').then((module) => ({ default: module.ParetoChart })));

export interface ReasonParetoProps {
  filters: DowntimeFilters;
  onChange: (patch: Partial<DowntimeFilters>) => void;
  /** a leaf (or not-coded) bar was chosen: list its events */
  onEvents: (selection: DrillSelection) => void;
}

/**
 * The ranking of the band's scope at the current level, and what a bar or row does when chosen. A derived starvation
 * row (D-P7-9) opens the origin unit's stops in Event Hub.
 */
function useReasonRanking({ filters, onChange, onEvents }: ReasonParetoProps) {
  const env = useEventHubEnv();
  const navigate = useNavigate();
  const query = useDowntimeReport(paretoQuery(filters), env.timezone);
  const report = query.data?.data;
  const unit = report?.unit ?? 's';
  const names = useMemo(() => new Map(env.allReasonCodes.map((code) => [code.id, reasonCodeName(code)])), [env.allReasonCodes]);
  const labelOf = (group: DowntimeGroupView) => breakdownLabel(group, names);
  const actionOf = (group: DowntimeGroupView) => barAction(group, filters.reasonPath, env.allReasonCodes);
  const choose = (group: DowntimeGroupView) => {
    if (group.origin) return navigate(originStopsHref(filters, group.origin));
    const action = actionOf(group);
    if (action.kind === 'drill') onChange({ reasonPath: [...filters.reasonPath, action.reasonId] });
    else onEvents({ reasonId: action.reasonId, label: labelOf(group), group, unit });
  };
  return { query, groups: report?.groups ?? [], unit, labelOf, drills: (group: DowntimeGroupView) => actionOf(group).kind === 'drill', choose };
}

/**
 * Downtime reasons (AN01; page 15 rulings 5–13): level-1 reasons, then the children of the chosen reason, down to the
 * stops list; duration or frequency. The card's title is for screen readers (the views row names it); the level path
 * stands in its place, with the status badge, the measure and one help button. The chart is drawn as before (D4-C);
 * the table under it holds the same rows with their figures. Bars and the cumulative share are the server's.
 */
export function ReasonPareto(props: ReasonParetoProps) {
  const { filters, onChange } = props;
  const { query, groups, unit, labelOf, drills, choose } = useReasonRanking(props);
  const basis = useCausesBasis(query.data, filters.approvedOnly);
  return (
    <ReportCard
      title={reasonCardTitle(filters.metric)}
      titleHidden
      lead={<ReasonLevelPath path={filters.reasonPath} onChange={(reasonPath) => onChange({ reasonPath })} />}
      help={reasonHelp({ metric: filters.metric, basis })}
      testId="reason-pareto"
      approvedOnly={filters.approvedOnly}
      query={query}
      response={query.data}
      isEmpty={groups.length === 0}
      emptyText={noPeriodText(query.data, 'No coded or uncoded downtime in the calculated periods.')}
      actions={<MetricToggle metric={filters.metric} onChange={(metric) => onChange({ metric })} />}
    >
      <ProductBasisNote basis={query.data?.data.productFilterBasis} />
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <ParetoChart groups={groups} unit={unit} labelOf={labelOf} onBar={choose} />
      </Suspense>
      <ReasonTable groups={groups} unit={unit} filters={filters} labelOf={labelOf} drills={drills} onChoose={choose} />
      {groups.flatMap((group) => (group.origin ? [group.origin] : [])).map((origin) => (
        <p key={origin.unitId} className="text-xs text-muted-foreground" data-testid="origin-drill-note">
          {originDrillNote(origin)}
        </p>
      ))}
    </ReportCard>
  );
}
