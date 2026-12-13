import { ReliabilityCard } from '../components/reliability-card';
import type { DowntimePageProps } from './page-types';

/**
 * Reliability (MTBF/MTTR) (page 17; owner 13 Dec 2026): the reliability card alone. A choice carried from another page
 * that these figures do not apply (products, shifts, crews, schedule class, micro-stops; ruling 3) is a line of its "!".
 */
export function DowntimeReliabilityPage({ filters }: DowntimePageProps) {
  return (
    <div data-testid="downtime-view-reliability">
      <ReliabilityCard filters={filters} />
    </div>
  );
}
