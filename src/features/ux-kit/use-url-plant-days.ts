import { useMemo } from 'react';
import { isUrlDate } from '@/api/v2/queries/time-window';
import type { LocalDateRange } from './date-inputs';
import { usePlantDaysAnswer, type PlantDaysWindow } from './use-plant-days-window';

/** The server window of an address's date-only `from` / `to`; `pending` while the server answers. */
export interface UrlPlantDays {
  window: PlantDaysWindow | null;
  pending: boolean;
}

/** `from` / `to` of an address when both are date-only (`?from=2026-11-01&to=2026-11-15`), in order; else null. */
export function urlDatesOf(params: URLSearchParams): LocalDateRange | null {
  const from = params.get('from')?.trim() ?? '';
  const to = params.get('to')?.trim() ?? '';
  return isUrlDate(from) && isUrlDate(to) && from <= to ? { start: from, end: to } : null;
}

/**
 * The address with its date-only bounds replaced by the server window of those production days (`window`), so a page
 * reads them as whole production days; unchanged without a window. The address itself keeps its dates.
 */
export function withPlantDays(params: URLSearchParams, window: PlantDaysWindow | null): URLSearchParams {
  if (!window || !urlDatesOf(params)) return params;
  const copy = new URLSearchParams(params);
  copy.set('from', window.from);
  copy.set('to', window.to);
  return copy;
}

/**
 * Date-only address bounds of a production-day page (PLA analytics, Reports, Downtime analysis, Event Hub) resolve
 * through the server (1.9 review fix 11): `from` = the first day's start, `to` = the last day's end, as the plant
 * calendar cuts them (HDPE 06:00: `?from=2026-11-01&to=2026-11-15` → 2026-11-01T02:30Z … 2026-11-16T02:30Z). Calendar
 * views (Historian) keep plant midnight. A refused range leaves the bounds to the page's own reading.
 */
export function useUrlPlantDays(params: URLSearchParams): UrlPlantDays {
  const dates = urlDatesOf(params);
  const start = dates?.start ?? null;
  const end = dates?.end ?? null;
  const asked = useMemo(() => (start && end ? { start, end } : null), [start, end]);
  const { window, error } = usePlantDaysAnswer(asked);
  return { window, pending: asked !== null && window === null && !error };
}

/** `params` read on the server's production days of its date-only bounds (see `useUrlPlantDays`). */
export function useProductionDayParams(params: URLSearchParams): URLSearchParams {
  const { window } = useUrlPlantDays(params);
  return useMemo(() => withPlantDays(params, window), [params, window]);
}
