import { useEffect, useState } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { urlWindow } from '@/api/v2/queries/time-window';
import { addCalendarDays } from '@/lib/dates';
import { rangeFromDates, type InstantRange } from '@/features/ux-kit/date-inputs';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const NO_RANGE: InstantRange = { from: null, to: null };

/**
 * The last `days` plant days up to and including `today` (the server clock's production day, Task 1.8b) as the date
 * picker's half-open range; empty until the clock answers.
 */
export function lastPlantDays(days: number, timeZone: string, today: string | null): InstantRange {
  if (!today) return NO_RANGE;
  return rangeFromDates({ start: addCalendarDays(today, 1 - days), end: today }, timeZone);
}

/**
 * The window named in the address (`from` / `to`, sent in the API's shape; a date-only bound starts at 00:00 plant
 * time of `timeZone`), or null when absent, unreadable or not ordered.
 */
export function windowFromParams(params: URLSearchParams, timeZone?: string): InstantRange | null {
  return urlWindow(params, timeZone);
}

/**
 * A chosen analysis window (default the last `days` plant days); re-based when the plant zone or the server's
 * production day changes.
 * With `inUrl` the chosen window lives in the address (`from` / `to`, QA L11), so reload and links keep it.
 */
export function usePlantWindow(days: number, timeZone: string, inUrl = false) {
  const [params, setParams] = useLatestSearchParams();
  const fromUrl = inUrl ? windowFromParams(params, timeZone) : null;
  const today = usePlantClock().clock?.operationalDate ?? null;
  const [local, setLocal] = useState<InstantRange>(() => lastPlantDays(days, timeZone, today));
  useEffect(() => setLocal(lastPlantDays(days, timeZone, today)), [days, timeZone, today]);
  const range = fromUrl ?? local;
  const setRange = (next: InstantRange) => {
    setLocal(next);
    if (!inUrl) return;
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next.from && next.to) {
        updated.set('from', next.from);
        updated.set('to', next.to);
      } else {
        updated.delete('from');
        updated.delete('to');
      }
      return updated;
    }, { replace: true });
  };
  const window = range.from && range.to ? { from: range.from, to: range.to } : null;
  return { range, setRange, window };
}
