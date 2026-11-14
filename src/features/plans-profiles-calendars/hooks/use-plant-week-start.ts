import { useActingTenant } from '@/features/settings/use-tenant-display-settings';

/** The plant's week start (`weekStart`; Saturday when unset), the order shift days read in (page 52 rulings 17, 19). */
export function usePlantWeekStart(): string | null | undefined {
  return useActingTenant().data?.weekStart;
}
