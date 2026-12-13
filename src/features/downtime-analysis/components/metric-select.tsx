import { BandSelect } from '@/features/pla-analytics/components/band-select';
import type { DowntimeMetric } from '../model/downtime-filters';

const METRICS: readonly DowntimeMetric[] = ['duration', 'frequency'];
const METRIC_TEXT: Record<DowntimeMetric, string> = { duration: 'Duration', frequency: 'Frequency' };

/**
 * "Duration · Frequency" (`?metric=`) as a field of the page's one filter row (owner 13 Dec 2026, round 2: a view's own
 * fields sit in the filter row, not in its card head), named by its options.
 */
export function MetricSelect({ metric, onChange }: { metric: DowntimeMetric; onChange: (metric: DowntimeMetric) => void }) {
  return <BandSelect<DowntimeMetric> id="downtime-metric" label="Measure" value={metric} options={METRICS} labelOf={(value) => METRIC_TEXT[value]} onChange={onChange} />;
}
