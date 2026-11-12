import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import type { AnalyticsScopeDefaults } from './use-analytics-scope';

/**
 * The PLA band starts from the header's unit when the URL has none; after that the band is the authority (owner D16,
 * answer 0.4). While the header selection loads, the default window waits for it.
 */
export function useHeaderUnitStart(): AnalyticsScopeDefaults {
  const { selection, loading } = usePlantSelection();
  const unitId = selection?.unit?.id;
  return { startUnitIds: unitId ? [unitId] : undefined, pending: loading };
}
