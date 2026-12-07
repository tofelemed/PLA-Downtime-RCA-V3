import type { WeekStart } from '@/api/v2/types/administration';
import { useActingTenant } from '@/features/settings/use-tenant-display-settings';

/** The plant's week start, the order shift days read in (page 52 rulings 17, 19); undefined until the plant loads. */
export function usePlantWeekStart(): WeekStart | undefined {
  return useActingTenant().data?.weekStart;
}
