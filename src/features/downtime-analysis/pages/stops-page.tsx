import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { StopRecordsCard } from '../components/stop-records-card';
import { notAppliedKinds, notAppliedText, type StopsView } from '../model/carried-filters';
import type { DowntimeFilters } from '../model/downtime-filters';
import { STOPS_VIEWS } from '../model/page-modes';
import type { DowntimePageProps } from './page-types';

const StateTimeline = lazy(() => import('../components/state-timeline').then((module) => ({ default: module.StateTimeline })));

/** Page 14 ruling 6 as a notice (owner 13 Dec 2026): the choices carried from another page that the view does not apply. */
function carriedNotices(filters: DowntimeFilters, view: StopsView): string[] {
  const text = notAppliedText(notAppliedKinds(filters, view), view);
  return text ? [text] : [];
}

/**
 * Stops & timeline (page 14; owner 13 Dec 2026): the view the views row chose — Stop records (default) or Stop timeline —
 * as one full-width card; a choice carried from another page that the view does not apply is a line of the card's one
 * "!", not a row. Code and Close stop for event writers only (ruling 12).
 */
export function DowntimeStopsPage({ filters, onCode, onClose }: DowntimePageProps) {
  const [params] = useLatestSearchParams();
  const { canWriteEvents } = useCapabilities();
  const view: StopsView = resolveView(STOPS_VIEWS.options, params.get(STOPS_VIEWS.param)) === 'timeline' ? 'timeline' : 'list';
  const notices = carriedNotices(filters, view);
  return (
    <div data-testid="downtime-view-stops">
      {view === 'timeline' ? (
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <StateTimeline filters={filters} notices={notices} />
        </Suspense>
      ) : (
        <StopRecordsCard filters={filters} onCode={canWriteEvents ? onCode : undefined} onClose={canWriteEvents ? onClose : undefined} notices={notices} />
      )}
    </div>
  );
}
