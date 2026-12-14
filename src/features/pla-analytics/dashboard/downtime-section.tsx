import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ControllableSwitch } from '@/features/downtime-analysis/components/controllable-switch';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import { SnapshotStatus } from '../components/snapshot-status';
import type { AnalyticsScope } from '../model/analytics-scope';
import { CardLink } from './card-link';
import { dashboardBasis, downtimeHelp } from './dashboard-help';
import { downtimeHref } from './dashboard-links';
import { DowntimePareto } from './downtime-pareto';
import { DowntimeTiles } from './downtime-tiles';
import { DowntimeTrendChart } from './downtime-trend-chart';
import { approvedEmptyText, NO_APPROVED_PERIOD_TEXT } from './kpi-unavailable';
import { useDowntimeSeries } from './use-downtime-series';

type Series = ReturnType<typeof useDowntimeSeries>;

/** The trend and the causes; one "No approved period in this window yet." when the window holds no approved period at all. */
function DowntimeCharts({ scope, series }: { scope: AnalyticsScope; series: Series }) {
  const response = series.query.data;
  const nothingApproved = series.steps.length === 0 && series.pareto.length === 0 && approvedEmptyText(response, '') === NO_APPROVED_PERIOD_TEXT;
  if (nothingApproved) return <DataState state="empty" detail={NO_APPROVED_PERIOD_TEXT} />;
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
      <DowntimeTrendChart steps={series.steps} emptyText="No downtime in this window." />
      <DowntimePareto scope={scope} groups={series.pareto} emptyText="No unplanned stops in this window." />
    </div>
  );
}

/**
 * Downtime of the window (page 39 rulings 6, 8, 10, 19): totals by class, stops and scheduled availability, each opening
 * its stop records; the trend by class and the unplanned causes with their drill line. Approved periods only.
 */
export function DowntimeSection({ scope, assetId }: { scope: AnalyticsScope; assetId?: string }) {
  const { canViewOperations } = useCapabilities();
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const [controllable, setControllable] = useState(false);
  const series = useDowntimeSeries(scope, assetId);
  const { query } = series;
  const basis = query.data ? dashboardBasis(scope, query.data.asOf, { timeZone: env.timezone, ...pref }) : null;
  const filters = <ControllableSwitch checked={controllable} onChange={setControllable} testId="dashboard-controllable-switch" />;
  const actions = canViewOperations ? <CardLink to={downtimeHref(scope)} label="Downtime analysis" testId="dashboard-downtime-link" /> : undefined;
  return (
    <Section framed title="Downtime" filters={filters} actions={actions} help={downtimeHelp({ basis })} className="overflow-x-clip">
      <div className="space-y-4" data-testid="dashboard-downtime">
        <SnapshotStatus response={query.data} approvedOnly />
        {query.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => query.refetch()}>
            <DowntimeTiles scope={scope} summary={series.summary} asset={series.asset} controllable={controllable} />
            <DowntimeCharts scope={scope} series={series} />
          </DataState>
        )}
      </div>
    </Section>
  );
}
