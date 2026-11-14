import { datesFromRange } from '@/features/ux-kit/date-inputs';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import type { GuideReadiness } from './use-guide-readiness';
import { useProductOptions } from './use-product-options';

/**
 * What the band is set to, in its controls' words, for the phone button (page 43 ruling 2): "No unit chosen", or
 * "Extruder1 — HDPE Extruder 1 · HD5502 · normal · 13 Nov 2026".
 */
export function useGuideBandSummary(guide: GuideReadiness, unitText: string): string {
  const products = useProductOptions(Boolean(guide.storageKey));
  const preference = useCalendarPreference();
  if (!guide.storageKey) return unitText;
  const product = products.items.find((item) => item.id === guide.filters.productId)?.code;
  const { start, end } = datesFromRange(guide.filters.range, guide.timezone);
  const window = formatShortDateRange(start, end, preference);
  return [unitText, product, guide.filters.operatingMode, window].filter(Boolean).join(' · ');
}
