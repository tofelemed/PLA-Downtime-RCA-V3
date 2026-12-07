import { useMemo } from 'react';
import { usePlantDayRange } from '@/api/v2/queries/plant-clock';
import type { PlantDayRange } from '@/api/v2/types/plant-clock';
import type { LocalDateRange } from './date-inputs';

/** A half-open UTC window `[from, to)`. */
export interface PlantDaysWindow {
  from: string;
  to: string;
}

/** The server range when it answers exactly the asked dates (a stale answer for other dates is never used). */
const answerFor = (range: PlantDayRange | null, start: string | null, end: string | null) =>
  range !== null && range.fromDate === start && range.toDate === end ? range : null;

/**
 * The server's UTC window of the inclusive production days `days.start`…`days.end` (`GET /v2/plant-clock`, Task 1.8b):
 * from the first day's start to the day after the last day's start, as the plant calendar cuts them. Null while it
 * loads, without both dates, or when the server refuses the range (no published calendar): never a guessed boundary.
 */
export function usePlantDaysWindow(days: LocalDateRange | null): PlantDaysWindow | null {
  const start = days?.start || null;
  const end = days?.end || null;
  const { range } = usePlantDayRange(start, end);
  const answered = answerFor(range, start, end);
  const from = answered?.start ?? null;
  const to = answered?.end ?? null;
  return useMemo(() => (from && to ? { from, to } : null), [from, to]);
}
