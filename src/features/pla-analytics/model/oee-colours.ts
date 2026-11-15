import { CHART_SERIES } from '@/features/ux-kit/chart-series';

/**
 * One colour per OEE component on every OEE chart (Dashboard OEE trend, PLA OEE over time), from the chart series
 * tokens, never a status colour (UI review 39.5, D16). OEE takes series 3, the hue set apart from all the others, since
 * its line is always drawn and each component line is switched on beside it.
 */
export const OEE_SERIES_COLOURS = {
  oee: CHART_SERIES[3],
  availability: CHART_SERIES[1],
  performance: CHART_SERIES[4],
  quality: CHART_SERIES[5],
} as const;

/** "Where production was lost": each OEE category in its trend colour; a loss without a category in series 3 (no OEE bar here). */
export const OEE_LOSS_COLOURS = {
  availability: OEE_SERIES_COLOURS.availability,
  performance: OEE_SERIES_COLOURS.performance,
  quality: OEE_SERIES_COLOURS.quality,
  notCategorised: CHART_SERIES[3],
} as const;

/** The trend colour of an OEE metric key, reconciled keys included (`reconciled_quality` → Quality's colour). */
export function oeeSeriesColour(metric: string): string | undefined {
  const base = metric.replace('reconciled_', '');
  return base in OEE_SERIES_COLOURS ? OEE_SERIES_COLOURS[base as keyof typeof OEE_SERIES_COLOURS] : undefined;
}
