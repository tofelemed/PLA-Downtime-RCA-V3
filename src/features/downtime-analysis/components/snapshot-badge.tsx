import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { FigureStatus } from './figure-status';

export interface SnapshotBadgeProps {
  response: AnalyticsResponse<{ calculationRunIds: string[] }>;
  approvedOnly: boolean;
}

/**
 * The page snapshot's one status (page 13 rulings 8, 9), built once by the page and shown on its first snapshot card;
 * the runs and as-of are in that card's help. The wrapper keeps `snapshot-runs` and the run ids the end-to-end journeys
 * read; no run id is on screen.
 */
export function SnapshotBadge({ response, approvedOnly }: SnapshotBadgeProps) {
  const runs = response.data.calculationRunIds;
  return <FigureStatus provisional={response.isProvisional} approvedOnly={approvedOnly} testId="snapshot-runs" data={{ 'data-run-ids': runs.join(',') }} />;
}
