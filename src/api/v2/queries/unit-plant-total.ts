import type { BodyOf } from '../schema-types';
import type { VersionFields } from '../types/profiles';
import { v2 } from '../v2';
import { useBaselineCommand } from './profile-commands';

export type PlantTotalChangeBody = BodyOf<'/api/v2/unit-plant-total-versions', 'post'>;

/** One version of a unit's "counts in plant total" (backend `src/v2/units/unit-plant-total-v2.view.ts`, P5 review I7). */
export interface UnitPlantTotalVersionView extends VersionFields {
  id: string;
  unitId: string;
  countsInPlantTotal: boolean;
  reason: string;
}

/** A draft change of a unit's plant-total setting; it applies once another user approves it (SuperAdmin: itself). */
export function useRequestPlantTotalChange() {
  return useBaselineCommand<PlantTotalChangeBody, UnitPlantTotalVersionView>(async (body, idempotencyKey) =>
    (
      await v2.post<UnitPlantTotalVersionView, '/api/v2/unit-plant-total-versions'>('/api/v2/unit-plant-total-versions', {
        body,
        idempotencyKey,
      })
    ).data,
  );
}
