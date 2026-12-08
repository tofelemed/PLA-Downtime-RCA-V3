import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { gridFilterSummary } from '../model/grid-filter-labels';
import { parseGridParams } from '../model/period-grid-params';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** The grid's filters in their options' words, read from the address the filters write (UI review 9.8). */
export function useGridFilterSummary(): string {
  const [search] = useLatestSearchParams();
  const pref = useCalendarPreference();
  return gridFilterSummary(parseGridParams(search), (date) => formatShortDate(date, pref, true));
}
