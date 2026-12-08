import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { CarriedFiltersNote } from '../components/carried-filters-note';
import { StopRecordsCard } from '../components/stop-records-card';
import { STOPS_VIEWS } from '../model/page-modes';
import type { DowntimePageProps } from './page-types';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const StateTimeline = lazy(() => import('../components/state-timeline').then((module) => ({ default: module.StateTimeline })));

/**
 * Stops & timeline (page 14): the view the views row chose — Stop records (default) or Stop timeline — under one note
 * when a choice carried from another page does not apply here. Code on uncoded stops for event writers only (ruling 12).
 */
export function DowntimeStopsPage({ filters, onCode }: DowntimePageProps) {
  const [params] = useLatestSearchParams();
  const { canWriteEvents } = useCapabilities();
  const view = resolveView(STOPS_VIEWS.options, params.get(STOPS_VIEWS.param)) === 'timeline' ? 'timeline' : 'list';
  return (
    <div className="space-y-4" data-testid="downtime-view-stops">
      <CarriedFiltersNote filters={filters} view={view} />
      {view === 'timeline' ? (
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <StateTimeline filters={filters} />
        </Suspense>
      ) : (
        <StopRecordsCard filters={filters} onCode={canWriteEvents ? onCode : undefined} />
      )}
    </div>
  );
}
