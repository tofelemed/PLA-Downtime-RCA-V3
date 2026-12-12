/**
 * The app's one chart frame (owner P01, 12 Dec 2026): a 220 px plot, ticks thinned by a fixed rule so a long window
 * reads as a few labelled steps (30 days: every 5th day; 13 weeks: every 2nd; up to 12 months: every month).
 */
export const CHART_PLOT_CLASS = 'h-[220px] w-full';

/** Recharts' `interval` for a category axis of `count` steps: 0 shows every label (a month axis up to the 13 months a 1-year window touches). */
export function tickInterval(count: number, grain?: string): number {
  if (count <= 12 || (grain === 'month' && count <= 13)) return 0;
  if (count <= 16) return 1;
  return Math.ceil(count / 7) - 1;
}
