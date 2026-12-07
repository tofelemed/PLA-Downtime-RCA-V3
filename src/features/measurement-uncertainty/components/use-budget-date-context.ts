import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { useCalendarPreference } from '@/lib/dates';
import type { BudgetDateContext } from '../model/budget-dates';

/** The plant zone, display calendar and the server's production day today, for the budget's short dates. */
export function useBudgetDateContext(timeZone: string): BudgetDateContext {
  const pref = useCalendarPreference();
  const today = usePlantClock().clock?.operationalDate ?? null;
  return { timeZone, pref, today };
}
