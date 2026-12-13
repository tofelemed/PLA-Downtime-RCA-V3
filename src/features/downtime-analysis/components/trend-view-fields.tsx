import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ViewFields } from '@/features/pla-analytics/components/view-slots';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import type { DowntimeMetric, ScheduleClass } from '../model/downtime-filters';

const METRICS: readonly DowntimeMetric[] = ['duration', 'frequency'];
const METRIC_LABELS: Readonly<Record<DowntimeMetric, string>> = { duration: 'By duration', frequency: 'By frequency' };

export interface TrendViewFieldsProps {
  metric: DowntimeMetric;
  onMetric: (metric: DowntimeMetric) => void;
  /** by shift with several classes: the class the shift lines draw, and the classes to pick from */
  shift?: { value: ScheduleClass; options: readonly ScheduleClass[]; onChange: (value: ScheduleClass) => void };
}

/**
 * The Trends views' own fields at the end of the page's one filter row (owner 13 Dec 2026, round 2: nothing in the card
 * head): the measure (`?metric=`, shared with Causes & Pareto and the Overview's trend) and, by shift, the class the shift
 * lines draw ("Unplanned by shift", as the PLA OEE trend's figure picker). Named by their options.
 */
export function TrendViewFields({ metric, onMetric, shift }: TrendViewFieldsProps) {
  return (
    <ViewFields>
      <BandSelect<DowntimeMetric> id="downtime-measure" label="Measure" value={metric} options={METRICS} labelOf={(value) => METRIC_LABELS[value]} onChange={onMetric} />
      {shift && (
        <BandSelect<ScheduleClass>
          id="downtime-shift-class"
          label="Class by shift"
          value={shift.value}
          options={shift.options}
          labelOf={(value) => `${labelOf(SCHEDULE_CLASS_LABELS, value)} by shift`}
          onChange={shift.onChange}
        />
      )}
    </ViewFields>
  );
}
