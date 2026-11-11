import type { WaterfallBarView } from '@/api/v2/types/period-overview';

/**
 * The tooltip line of a waterfall bar: its name and the server's change (a total: its value) with the unit —
 * "Quality loss: -15.00 t", never the data key (owner text rule, 11 Nov 2026). Returned as Recharts' [value, name].
 */
export function waterfallTooltipEntry(point: { name: string; bar: WaterfallBarView }, format: (value: string | null | undefined) => string, unit: string): [string, string] {
  return [`${format(point.bar.delta ?? point.bar.end)}${unit}`, point.name];
}
