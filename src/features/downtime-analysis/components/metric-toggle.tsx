import { ToggleGroup, ToggleGroupItem } from '@/features/ux-kit/controls/toggle-group';
import type { DowntimeMetric } from '../model/downtime-filters';

export interface MetricToggleProps {
  metric: DowntimeMetric;
  onChange: (metric: DowntimeMetric) => void;
}

/**
 * "Duration · Frequency": the measure of the downtime cards (`?metric=`), one control reused on Causes & Pareto's reasons
 * and on the trend and crew cards of Trends & comparisons (page 16 ruling 5).
 */
export function MetricToggle({ metric, onChange }: MetricToggleProps) {
  return (
    <ToggleGroup type="single" size="sm" value={metric} onValueChange={(value) => value && onChange(value as DowntimeMetric)} aria-label="Measure">
      <ToggleGroupItem value="duration">Duration</ToggleGroupItem>
      <ToggleGroupItem value="frequency">Frequency</ToggleGroupItem>
    </ToggleGroup>
  );
}
