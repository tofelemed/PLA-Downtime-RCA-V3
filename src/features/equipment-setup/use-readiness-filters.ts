import { useCallback, useEffect, useState } from 'react';
import { lastPlantDay, validReadinessRange, type ReadinessFilters } from './readiness-model';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function readFilters(key: string | null, timezone: string, dayStart: string): ReadinessFilters {
  const fallback = { productId: '', operatingMode: 'normal', range: lastPlantDay(timezone, Date.now(), dayStart) };
  if (!key) return fallback;
  try {
    const row = JSON.parse(sessionStorage.getItem(key) ?? 'null') as ReadinessFilters | null;
    if (!row || (row.productId !== '' && !uuid.test(row.productId)) || typeof row.operatingMode !== 'string' || row.operatingMode.length > 64) return fallback;
    return validReadinessRange(row.range) ? row : fallback;
  } catch { return fallback; }
}
/**
 * The filters of one plant, user and unit (`key`; null while no unit is chosen: nothing is stored). A new key reads its
 * own stored filters, as a remount did (page 43 G3); only filter preferences are stored, never readiness.
 */
export function useReadinessFilters(key: string | null, timezone: string, dayStart: string) {
  const [state, setState] = useState(() => ({ key, filters: readFilters(key, timezone, dayStart) }));
  let filters = state.filters;
  if (state.key !== key) {
    filters = readFilters(key, timezone, dayStart);
    setState({ key, filters });
  }
  useEffect(() => {
    if (!key) return;
    try { sessionStorage.setItem(key, JSON.stringify(filters)); } catch { /* In-memory filters still work. */ }
  }, [key, filters]);
  const setFilters = useCallback((next: ReadinessFilters) => setState((current) => ({ ...current, filters: next })), []);
  return [filters, setFilters] as const;
}
