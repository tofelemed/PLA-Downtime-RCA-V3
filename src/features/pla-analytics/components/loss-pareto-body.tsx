import { lazy, Suspense } from 'react';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import type { AnalyticsScope } from '../model/analytics-scope';
import { lossGroupLink, noLinkReason } from '../model/links';
import { LossTable } from './loss-table';

const LossParetoBars = lazy(() => import('../charts/loss-pareto-bars').then((m) => ({ default: m.LossParetoBars })));

export interface LossParetoBodyProps {
  data: LossTreeView;
  scope: AnalyticsScope;
  /** the unit or currency shown (one at a time, pla-sme invariant 13) */
  unit: string | null;
  groupTitle: string;
  /** the valuation view in use, named in the Amount heading (value only) */
  viewLabel?: string;
  testId: string;
}

/**
 * A loss card's figures (Loss tree, Top opportunities): the Pareto bars of the largest groups, then the table of every
 * group with the server total as its footer. Bars and rows open the same records.
 */
export function LossParetoBody({ data, scope, unit, groupTitle, viewLabel, testId }: LossParetoBodyProps) {
  const groups = data.groups.filter((group) => group.unit === unit);
  const linkOf = (group: (typeof groups)[number]) => lossGroupLink(scope, data.groupBy, group);
  return (
    <div className="space-y-3">
      <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
        <LossParetoBars groups={groups} unit={unit} metric={data.metric} linkOf={linkOf} />
      </Suspense>
      <LossTable
        groups={groups}
        total={data.totals.find((total) => total.unit === unit)}
        metric={data.metric}
        groupTitle={groupTitle}
        viewLabel={viewLabel}
        testId={testId}
        rowLink={linkOf}
        noLinkReason={(group) => noLinkReason(data.groupBy, group)}
      />
    </div>
  );
}
