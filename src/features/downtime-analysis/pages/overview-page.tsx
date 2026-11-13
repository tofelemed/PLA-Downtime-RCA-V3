import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { CurrentStopsPanel } from '@/features/event-hub/components/current-stops-panel';
import { useCurrentStops } from '@/features/event-hub/hooks/use-current-stops';
import { KpiSummary } from '../components/kpi-summary';
import { TrendPanel } from '../components/trend-panel';
import { pageViews } from '../model/bundle-views';
import type { DowntimePageProps } from './page-types';

/** Page 13 F4: with nothing open the panel is one quiet line above the summary, not an empty column beside it. */
const NONE_OPEN = 'Current stops: none open.';

/**
 * The Downtime overview: the Downtime summary, the current stops and the trend. A 20 rem side column holds the current
 * stops only while one is open (or their read failed, so Retry stays beside the figures); otherwise the summary takes
 * the full width under one quiet line (page 13 F4). The panel's query and title are the Event Hub's, unchanged.
 */
export function DowntimeOverviewPage({ filters, bundle, onClose, onCode, status }: DowntimePageProps) {
  const stops = useCurrentStops(filters.unitIds);
  const open = flattenPages(stops.data?.pages).length > 0 || stops.isError;
  const summary = <KpiSummary bundle={bundle} filters={filters} status={status} />;
  return (
    <div className="space-y-5" data-testid="downtime-view-overview">
      {open ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          {summary}
          <div><CurrentStopsPanel unitIds={filters.unitIds} onClose={onClose} onCode={onCode} /></div>
        </div>
      ) : (
        <>
          <CurrentStopsPanel unitIds={filters.unitIds} onClose={onClose} onCode={onCode} emptyLine={NONE_OPEN} />
          {summary}
        </>
      )}
      <TrendPanel filters={filters} bundle={bundle} views={pageViews(filters)} sharedStatus />
    </div>
  );
}
