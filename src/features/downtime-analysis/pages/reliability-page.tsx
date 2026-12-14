import { ReliabilityAssets } from '../components/reliability-assets';
import { ReliabilityCard } from '../components/reliability-card';
import type { DowntimePageProps } from './page-types';

/**
 * Reliability (MTBF/MTTR) (page 17; owner 13 Dec 2026): the reliability card, then (owner 14 Dec 2026) the same report's
 * per-asset rows as the "By asset" table. A choice carried from another page that these figures do not apply (products,
 * shifts, crews, schedule class, micro-stops; ruling 3) is a line of the reliability card's "!".
 */
export function DowntimeReliabilityPage({ filters }: DowntimePageProps) {
  return (
    <div className="space-y-4" data-testid="downtime-view-reliability">
      <ReliabilityCard filters={filters} />
      <ReliabilityAssets filters={filters} />
    </div>
  );
}
