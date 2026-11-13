import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { formatDuration } from '@/features/ux-kit/format/duration';
import type { DigitSystem } from '@/lib/dates';
import { formatCount, formatRatio } from './kpi-display';

/** Name and figure of a tooltip line are joined by a space: "Downtime 14 h 59 min", never the chart's default " : ". */
export const PARETO_TOOLTIP_SEPARATOR = ' ';

/** The bar series' name: the ranking's measure. */
export function paretoValueName(unit: 's' | 'count'): string {
  return unit === 'count' ? 'Stops' : 'Downtime';
}

export const CUMULATIVE_SHARE_NAME = 'Cumulative share';

/**
 * One line of the Pareto tooltip (page 15 screenshot check F1) as the chart's [figure, name]: the bar's server figure under
 * its measure ("Downtime 14 h 59 min", "Stops 37") or the server's cumulative share ("Cumulative share 94.6 %"); the
 * reason stays the tooltip's title. Formatting only.
 */
export function paretoTooltipEntry(dataKey: unknown, point: { group: DowntimeGroupView } | undefined, unit: 's' | 'count', digits?: DigitSystem): [string, string] {
  if (dataKey === 'cumulative') return [formatRatio(point?.group.cumulativeShare, 1, digits), CUMULATIVE_SHARE_NAME];
  const value = point?.group.value ?? null;
  return [unit === 's' ? formatDuration(value, 'long', digits) : formatCount(value, digits), paretoValueName(unit)];
}
