import { CurrentStopsPanel } from '@/features/event-hub/components/current-stops-panel';
import { KpiSummary } from '../components/kpi-summary';
import { TrendPanel } from '../components/trend-panel';
import { pageViews } from '../model/bundle-views';
import type { DowntimePageProps } from './page-types';

export function DowntimeOverviewPage({ filters, bundle, onClose, onCode, status }: DowntimePageProps) {
  return (
    <div className="space-y-5" data-testid="downtime-view-overview">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <KpiSummary bundle={bundle} filters={filters} status={status} />
        <div><CurrentStopsPanel unitIds={filters.unitIds} onClose={onClose} onCode={onCode} /></div>
      </div>
      <TrendPanel filters={filters} bundle={bundle} views={pageViews(filters)} sharedStatus />
    </div>
  );
}
