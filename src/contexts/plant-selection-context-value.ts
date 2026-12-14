import { createContext, useContext } from 'react';
import type { DirectoryAsset, DirectoryOrganization, DirectoryPlant, DirectoryUnit } from '@/api/v2/types/plant-directory';

export interface PlantSelection {
  organization?: DirectoryOrganization;
  tenant?: DirectoryPlant;
  unit?: DirectoryUnit;
  asset?: DirectoryAsset;
}

export interface PlantSelectionContextType {
  selection: PlantSelection | null;
  setSelection: (selection: PlantSelection | null) => void;
  loading: boolean;
}

/**
 * The plant selection's React context, in a module of its own: shell pieces that may render without a provider read it
 * through `useOptionalPlantSelection`, and a test that mocks `PlantSelectionContext.tsx` does not replace this module.
 */
export const PlantSelectionContext = createContext<PlantSelectionContextType | undefined>(undefined);

/** The plant selection where a provider is mounted, else null (shell pieces also rendered without one, e.g. in tests). */
export const useOptionalPlantSelection = (): PlantSelectionContextType | null => useContext(PlantSelectionContext) ?? null;
