import { CHART_SERIES } from '@/features/ux-kit/chart-series';
import type { ScheduleClass } from './downtime-filters';

export interface ClassColour {
  /** chart fill (Recharts) */
  chart: string;
  /** Tailwind background class (timeline bars, legend swatches) */
  fill: string;
}

/**
 * Schedule-class colours of the downtime charts and the stop timeline (Dashboard and Downtime pages): chart series
 * tokens, never the status colours (UI review 39.5; downtime-sme: classification is not state). Planned and unplanned,
 * always drawn side by side, take the best-separated pair (series 6 and 3); external series 4; not classified the
 * neutral slate, series 5. On the timeline Not classified stays the hatched grey gap (downtime-sme invariant 4), so it
 * never relies on the fill alone. Each class is named in the legend.
 */
export const CLASS_COLOURS: Readonly<Record<ScheduleClass, ClassColour>> = {
  planned: { chart: CHART_SERIES[6], fill: 'bg-chart-series-6' },
  unplanned: { chart: CHART_SERIES[3], fill: 'bg-chart-series-3' },
  external: { chart: CHART_SERIES[4], fill: 'bg-chart-series-4' },
  unknown: { chart: CHART_SERIES[5], fill: 'bg-state-unknown bg-hatch-unknown' },
};
