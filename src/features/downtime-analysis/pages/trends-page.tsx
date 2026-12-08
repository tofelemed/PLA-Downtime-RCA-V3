import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { CalendarComparison } from '../components/calendar-comparison';
import { CrewComparison } from '../components/crew-comparison';
import { TrendPanel } from '../components/trend-panel';
import { pageViews } from '../model/bundle-views';
import type { DowntimeMetric } from '../model/downtime-filters';
import { TRENDS_VIEWS } from '../model/page-modes';
import type { DowntimePageProps } from './page-types';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * Trends & comparisons (page 16): the view the views row chose — Time trend (default), Crew comparison or Previous-period
 * comparison. The trend and crew cards carry the measure toggle and the snapshot's badge, which a window with nothing
 * calculated does not show (its message says why); each comparison column states its own.
 */
export function DowntimeTrendsPage({ filters, bundle, onChange, status }: DowntimePageProps) {
  const [params] = useLatestSearchParams();
  const mode = resolveView(TRENDS_VIEWS.options, params.get(TRENDS_VIEWS.param));
  const views = pageViews(filters);
  const shown = bundle.data?.coverage.ratio === 0 ? undefined : status;
  const onMetric = (metric: DowntimeMetric) => onChange({ metric });
  return (
    <div className="space-y-4" data-testid="downtime-view-trends">
      {mode === 'crew' ? <CrewComparison filters={filters} bundle={bundle} views={views} status={shown} onMetric={onMetric} />
        : mode === 'calendar' ? <CalendarComparison filters={filters} bundle={bundle} />
          : <TrendPanel filters={filters} bundle={bundle} views={views} status={shown} titleHidden onMetric={onMetric} />}
    </div>
  );
}
