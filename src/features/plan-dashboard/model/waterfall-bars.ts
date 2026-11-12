import type { WaterfallBarView } from '@/api/v2/types/period-overview';

/** How a waterfall bar is drawn: totals neutral, losses red, gains green (waterfall convention). */
export type WaterfallTone = 'total' | 'loss' | 'gain';

/**
 * The tone of a bar from the server's change. Over-accounted adds back to the running total, but it is an error that
 * blocks submission, not good news, so it is drawn as a loss, never in the gain colour (owner D16, UI review 1.9).
 */
export function waterfallTone(bar: Pick<WaterfallBarView, 'key' | 'kind' | 'delta'>): WaterfallTone {
  if (bar.kind === 'total') return 'total';
  if (bar.key === 'over_accounted') return 'loss';
  return bar.delta !== null && bar.delta.startsWith('-') ? 'loss' : 'gain';
}

/**
 * Whether a bar carries its value label: below 640 px only the two totals do, so the labels never run into each other;
 * every figure stays in the values table and the tooltips (owner D16, UI review 1.8).
 */
export function carriesValueLabel(bar: Pick<WaterfallBarView, 'kind'>, narrow: boolean): boolean {
  return !narrow || bar.kind === 'total';
}
