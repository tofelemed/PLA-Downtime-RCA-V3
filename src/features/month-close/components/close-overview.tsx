import type { MonthCloseView } from '@/api/v2/types/month-close';
import { CloseDeadlines } from './close-deadlines';
import { CloseMateriality } from './close-materiality';
import { CloseSignOffs } from './close-sign-offs';
import { PrerequisitesCard } from './prerequisites-card';

/**
 * Overview (page 37 ruling 6): Prerequisites full width; then Close status (with Materiality under it) beside Sign-offs;
 * one column below 1024 px in that order.
 */
export function CloseOverview({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  return (
    <div className="space-y-5">
      <PrerequisitesCard view={view} params={params} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <CloseDeadlines view={view} />
          <CloseMateriality view={view} />
        </div>
        <div className="min-w-0" data-testid="close-sign-offs">
          <CloseSignOffs key={view.monthKey} view={view} />
        </div>
      </div>
    </div>
  );
}
