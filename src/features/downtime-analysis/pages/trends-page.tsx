import { useState } from 'react';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { CalendarComparison } from '../components/calendar-comparison';
import { CrewComparison } from '../components/crew-comparison';
import { TrendPanel } from '../components/trend-panel';
import { TrendViewFields } from '../components/trend-view-fields';
import { pageViews, trendClasses } from '../model/bundle-views';
import type { DowntimeMetric, ScheduleClass } from '../model/downtime-filters';
import { TRENDS_VIEWS } from '../model/page-modes';
import type { DowntimePageProps } from './page-types';

/** By shift the lines draw the loss class first (owner 13 Dec 2026: red = unplanned is the loss to watch). */
const FIRST_SHIFT_CLASS: ScheduleClass = 'unplanned';

/**
 * Trends & comparisons (page 16; owner 13 Dec 2026): the view the views row chose — Time trend (default), Crew comparison
 * or Previous-period comparison — as one card. The trend and crew views put their measure (and, by shift, the class the
 * shift lines draw) in the page's filter row; the cards carry the snapshot's badge, which a window with nothing
 * calculated does not show (its message says why); each comparison column states its own.
 */
export function DowntimeTrendsPage({ filters, bundle, onChange, status }: DowntimePageProps) {
  const [params] = useLatestSearchParams();
  const [picked, setPicked] = useState<ScheduleClass>(FIRST_SHIFT_CLASS);
  const mode = resolveView(TRENDS_VIEWS.options, params.get(TRENDS_VIEWS.param));
  const views = pageViews(filters);
  const shown = bundle.data?.coverage.ratio === 0 ? undefined : status;
  const onMetric = (metric: DowntimeMetric) => onChange({ metric });
  const classes = trendClasses(filters);
  const shiftClass = classes.includes(picked) ? picked : classes[0];
  const byShift = mode === 'trend' && filters.trendBy === 'shift' && classes.length > 1;
  return (
    <div className="space-y-4" data-testid="downtime-view-trends">
      {mode !== 'calendar' && <TrendViewFields metric={filters.metric} onMetric={onMetric} shift={byShift ? { value: shiftClass, options: classes, onChange: setPicked } : undefined} />}
      {mode === 'crew' ? <CrewComparison filters={filters} bundle={bundle} views={views} status={shown} />
        : mode === 'calendar' ? <CalendarComparison filters={filters} bundle={bundle} />
          : <TrendPanel filters={filters} bundle={bundle} views={views} status={shown} titleHidden shiftClass={shiftClass} />}
    </div>
  );
}
