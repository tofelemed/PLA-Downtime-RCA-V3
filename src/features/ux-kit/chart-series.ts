/**
 * The Traverse chart series tokens (skill §6, `chart.series.<n>`), the colours of a chart's series. Status colours
 * (danger, warning, success, the unit states) stay with labelled states and are never a series (§4, §6; UI review 39.5,
 * D16). A series hue means nothing outside its chart's legend, and the legend and labels carry each series' name.
 *
 * Series 2 is violet, which the design system keeps for the labelled AI layer, so the charts do not use it. Each chart
 * picks its series so that the pairs drawn side by side are the best separated ones the palette has (dataviz
 * validator: series 3 sets apart from every other; 1 beside 5 and 1 beside 6 are the weakest pairs).
 */
export const CHART_SERIES = {
  1: 'var(--traverse-chart-series-1)',
  2: 'var(--traverse-chart-series-2)',
  3: 'var(--traverse-chart-series-3)',
  4: 'var(--traverse-chart-series-4)',
  5: 'var(--traverse-chart-series-5)',
  6: 'var(--traverse-chart-series-6)',
} as const;
