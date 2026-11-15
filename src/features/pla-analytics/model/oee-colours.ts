/**
 * The dashboard's OEE trend colours, one map for both OEE trends (Dashboard OEE trend, PLA OEE over time): the chart
 * palette, never the plant branding; Availability is a neutral slate, never the alarm red (owner D34, D4-C).
 */
export const OEE_SERIES_COLOURS = {
  oee: 'hsl(var(--chart-1))',
  availability: 'hsl(var(--chart-8))',
  performance: 'hsl(var(--chart-2))',
  quality: 'hsl(var(--chart-warning))',
} as const;

/** The trend colour of an OEE metric key, reconciled keys included (`reconciled_quality` → Quality's colour). */
export function oeeSeriesColour(metric: string): string | undefined {
  const base = metric.replace('reconciled_', '');
  return base in OEE_SERIES_COLOURS ? OEE_SERIES_COLOURS[base as keyof typeof OEE_SERIES_COLOURS] : undefined;
}
