import { usePlantSelection } from '@/contexts/PlantSelectionContext';

/** The selected plant's organization name for a shared product's words ("Marun"; page 49 ruling 8). */
export function useOrganizationName(): string {
  return usePlantSelection().selection?.organization?.name ?? 'the organization';
}
