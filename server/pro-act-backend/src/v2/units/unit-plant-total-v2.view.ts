import { UnitPlantTotalVersion } from '../../plant-model/entities/unit-plant-total-version.entity';
import { VersionFields, versionFields } from '../profiles/profile-v2.view';

/** One version of a unit's "counts in plant total" (P5 review I7); `inForce` = the setting reports read today. */
export interface UnitPlantTotalVersionV2View extends VersionFields {
  id: string;
  unitId: string;
  countsInPlantTotal: boolean;
  reason: string;
}

export function toUnitPlantTotalVersionView(
  row: UnitPlantTotalVersion,
): UnitPlantTotalVersionV2View {
  return {
    id: row.id,
    unitId: row.unitId,
    countsInPlantTotal: row.countsInPlantTotal,
    reason: row.reason,
    ...versionFields(row),
  };
}
