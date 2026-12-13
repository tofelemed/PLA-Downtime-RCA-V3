import { lazy, Suspense, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ViewFields } from '@/features/pla-analytics/components/view-slots';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { breakdownLabel, originStopsHref } from '../model/breakdown-label';
import { reasonNotices } from '../model/causes-notices';
import type { DowntimeFilters } from '../model/downtime-filters';
import { noPeriodText } from '../model/empty-text';
import { barAction, paretoQuery, reasonCodeName, type DrillSelection } from '../model/reason-drill';
import { reasonCardTitle, reasonHelp } from '../model/reason-help';
import { reasonParts } from '../model/reason-parts';
import { MetricSelect } from './metric-select';
import { ReasonLevelPath } from './reason-level-path';
import { ReasonTable } from './reason-table';
import { cardStatus } from './card-status';
import { ReportCard } from './report-card';

const ReasonParetoBars = lazy(() => import('./charts/reason-pareto-bars').then((module) => ({ default: module.ReasonParetoBars })));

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
  const partsOf = (group: DowntimeGroupView) => reasonParts(group, env.allReasonCodes);
  const actionOf = (group: DowntimeGroupView) => barAction(group, filters.reasonPath, env.allReasonCodes);
  const choose = (group: DowntimeGroupView) => {
    if (group.origin) return navigate(originStopsHref(filters, group.origin));
    const action = actionOf(group);
    if (action.kind === 'drill') onChange({ reasonPath: [...filters.reasonPath, action.reasonId] });
    else onEvents({ reasonId: action.reasonId, label: labelOf(group), group, unit });
  };
  return { query, groups: report?.groups ?? [], unit, labelOf, partsOf, drills: (group: DowntimeGroupView) => actionOf(group).kind === 'drill', choose };
}

/**
 * Downtime reasons (AN01; owner 13 Dec 2026): level-1 reasons, then the children of the chosen reason, down to the stops
 * list; duration or frequency. The measure and the level path are fields of the page's filter row; the card's slim head
 * holds Provisional at its start and the formula "?" and ONE "!" at its end. The ten largest reasons as horizontal bars,
 * then the table of every reason with what the bars do not carry. Bars and the cumulative share are the server's.
 */
export function ReasonPareto(props: ReasonParetoProps) {
  const { filters, onChange } = props;
  const { query, groups, unit, labelOf, partsOf, drills, choose } = useReasonRanking(props);
  const { digits } = useNumberFormat();
  const response = query.data;
  const notices = reasonNotices({ response, approvedOnly: filters.approvedOnly, digits, productBasis: response?.data.productFilterBasis, groups });
  return (
    <>
      <ViewFields>
        <MetricSelect metric={filters.metric} onChange={(metric) => onChange({ metric })} />
        <ReasonLevelPath path={filters.reasonPath} onChange={(reasonPath) => onChange({ reasonPath })} />
      </ViewFields>
      <ReportCard
        title={reasonCardTitle(filters.metric)}
        titleHidden
        splitHead
        status={cardStatus(response, filters.approvedOnly)}
        help={reasonHelp(filters.metric)}
        notices={notices}
        testId="reason-pareto"
        query={query}
        response={response}
        isEmpty={groups.length === 0}
        emptyText={noPeriodText(response, 'No coded or uncoded downtime in the calculated periods.')}
      >
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <ReasonParetoBars groups={groups} unit={unit} nameOf={(group) => partsOf(group).name} labelOf={labelOf} onBar={choose} />
        </Suspense>
        <ReasonTable groups={groups} unit={unit} filters={filters} labelOf={labelOf} partsOf={partsOf} drills={drills} onChoose={choose} />
      </ReportCard>
    </>
  );
}
