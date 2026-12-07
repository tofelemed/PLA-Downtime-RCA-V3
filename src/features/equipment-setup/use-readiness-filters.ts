import { useCallback, useEffect, useState } from 'react';
import { lastPlantDay, validReadinessRange, type ReadinessFilters } from './readiness-model';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_RANGE = { from: null, to: null };
/** The default filters: the last production day before `today` (no window until the plant clock answers). */
const defaultFilters = (timezone: string, today: string | null): ReadinessFilters => ({
  productId: '',
  operatingMode: 'normal',
  range: today ? lastPlantDay(timezone, today) : NO_RANGE,
});
/** Stored filters, else the default. */
function readFilters(key: string | null, timezone: string, today: string | null): ReadinessFilters {
  const fallback = defaultFilters(timezone, today);
  if (!key) return fallback;
  try {
    const row = JSON.parse(sessionStorage.getItem(key) ?? 'null') as ReadinessFilters | null;
    if (!row || (row.productId !== '' && !uuid.test(row.productId)) || typeof row.operatingMode !== 'string' || row.operatingMode.length > 64) return fallback;
    return validReadinessRange(row.range) ? row : fallback;
  } catch { return fallback; }
}
/**
 * The filters of one plant, user and unit (`key`; null while no unit is chosen: nothing is stored). A new key reads its
 * own stored filters, as a remount did (page 43 G3); so does a new server production day (`today`, the default window's
 * anchor). Only filter preferences are stored, never readiness.
 */
export function useReadinessFilters(key: string | null, timezone: string, today: string | null) {
  const [state, setState] = useState(() => ({ key, today, filters: readFilters(key, timezone, today) }));
  let filters = state.filters;
  if (state.key !== key || state.today !== today) {
    filters = readFilters(key, timezone, today);
    setState({ key, today, filters });
  }
  useEffect(() => {
    if (!key || !filters.range.from) return;
    try { sessionStorage.setItem(key, JSON.stringify(filters)); } catch { /* In-memory filters still work. */ }
  }, [key, filters]);
  const setFilters = useCallback((next: ReadinessFilters) => setState((current) => ({ ...current, filters: next })), []);
  return [filters, setFilters] as const;
}
