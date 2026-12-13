import { useMemo } from 'react';
import { CurrentStopsPanel } from '@/features/event-hub/components/current-stops-panel';
import { KpiSummary } from '../components/kpi-summary';
import { TrendPanel } from '../components/trend-panel';
import { pageViews } from '../model/bundle-views';
import { overviewFilters } from '../model/overview-grain';
import type { DowntimePageProps } from './page-types';

/** Page 13 F4: with nothing open the panel is one quiet line, not an empty card. */
const NONE_OPEN = 'Current stops: none open.';

/**
 * The Downtime overview (owner 13 Dec 2026): a bento of full-width rows with no empty space — the current stops (live,
 * whatever the window; Close stop and Code for event writers), the Downtime summary as KPI cards, then the trend, stepped
 * by the window (a 1-year window by month). The panel's query and title are the Event Hub's, unchanged.
 */
export function DowntimeOverviewPage({ filters, bundle, onClose, onCode, status }: DowntimePageProps) {
  const trendFilters = useMemo(() => overviewFilters(filters), [filters]);
  return (
    <div className="space-y-5" data-testid="downtime-view-overview">
      <CurrentStopsPanel unitIds={filters.unitIds} onClose={onClose} onCode={onCode} emptyLine={NONE_OPEN} />
      <KpiSummary bundle={bundle} filters={filters} status={status} />
      <TrendPanel filters={trendFilters} bundle={bundle} views={pageViews(trendFilters)} sharedStatus plain />
    </div>
  );
}
