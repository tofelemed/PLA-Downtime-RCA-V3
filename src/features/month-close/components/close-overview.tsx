import type { MonthCloseView } from '@/api/v2/types/month-close';
import { CloseDeadlines } from './close-deadlines';
import { CloseMateriality } from './close-materiality';
import { CloseProgress } from './close-progress';
import { PrerequisitesCard } from './prerequisites-card';

/**
 * Overview (owner decision 1, 13 Dec 2026): a one-month checklist in a bento grid — Close steps full width, then the
 * prerequisites' blocker cards beside Deadlines and Materiality; one column below 1024 px in that order.
 */
export function CloseOverview({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  return (
    <div className="space-y-5">
      <CloseProgress view={view} />
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <PrerequisitesCard view={view} params={params} />
        </div>
        <div className="min-w-0 space-y-5">
          <CloseDeadlines view={view} />
          <CloseMateriality view={view} />
        </div>
      </div>
    </div>
  );
}
