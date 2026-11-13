import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useAsOfText } from '../hooks/use-snapshot-basis';
import { FigureStatus } from './figure-status';

export interface SnapshotBadgeProps {
  response: AnalyticsResponse<{ calculationRunIds: string[] }>;
  approvedOnly: boolean;
  /** the card it sits on has no help button yet: the runs and as-of stay behind an ⓘ (page 13 ruling 8) */
  withInfo?: boolean;
}

/**
 * The page snapshot's one status (page 13 rulings 8, 9), built once by the page and shown on its first snapshot card.
 * The wrapper keeps `snapshot-runs` and the run ids the end-to-end journeys read; no run id is on screen.
 */
export function SnapshotBadge({ response, approvedOnly, withInfo = false }: SnapshotBadgeProps) {
  const { number } = useNumberFormat();
  const asOf = useAsOfText(response);
  const runs = response.data.calculationRunIds;
  const info = withInfo ? `Summary, trend and breakdowns use ${runs.length === 1 ? 'the same calculation run' : `the same ${number(runs.length)} calculation runs`}${asOf ? ` · as of ${asOf}` : ''}.` : undefined;
  return <FigureStatus provisional={response.isProvisional} approvedOnly={approvedOnly} info={info} testId="snapshot-runs" data={{ 'data-run-ids': runs.join(',') }} />;
}
