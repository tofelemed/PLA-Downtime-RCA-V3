import { CarriedFiltersNote } from '../components/carried-filters-note';
import { ReliabilityCard } from '../components/reliability-card';
import type { DowntimePageProps } from './page-types';

/**
 * Reliability (MTBF/MTTR) (page 17): the reliability card under one note when a choice carried from another page
 * (products, shifts, crews, schedule class, micro-stops) is not applied to these figures (ruling 3).
 */
export function DowntimeReliabilityPage({ filters }: DowntimePageProps) {
  return (
    <div className="space-y-4" data-testid="downtime-view-reliability">
      <CarriedFiltersNote filters={filters} view="reliability" />
      <ReliabilityCard filters={filters} />
    </div>
  );
}
