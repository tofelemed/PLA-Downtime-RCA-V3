import { useCallback } from 'react';
import { plantDayOf } from '@/features/rca/model/plant-day';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';

/**
 * The plant day of an instant in the short form with the year ("18 Oct 2026", owner date rule): a knowledge base spans
 * years, so the year stays (page 24 ruling 11). The plant calendar and digits apply.
 */
export function useKnowledgeDay(): (iso: string | null | undefined) => string {
  const { timezone } = usePlantTimezone();
  const preference = useCalendarPreference();
  return useCallback((iso: string | null | undefined) => formatShortDate(plantDayOf(iso, timezone), preference), [timezone, preference]);
}
