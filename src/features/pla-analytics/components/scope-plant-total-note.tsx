import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { PlantTotalNote } from './plant-total-note';

function WithUnitCodes({ plantTotal }: { plantTotal: PlantTotalV2View }) {
  const units = useUnits();
  const rows = useMemo(() => flattenPages(units.data?.pages).map((unit) => ({ id: unit.id, code: unit.code })), [units.data]);
  return <PlantTotalNote plantTotal={plantTotal} units={rows} />;
}

/**
 * {@link PlantTotalNote} with the unit codes from the caller's units (5.7b). The units are read only when the note has
 * something to say (a unit left out, or a counted unit feeding another).
 */
export function ScopePlantTotalNote({ plantTotal }: { plantTotal: PlantTotalV2View | null | undefined }) {
  if (!plantTotal || (plantTotal.leftOutUnitIds.length === 0 && plantTotal.countedFeedsCounted.length === 0)) return null;
  return <WithUnitCodes plantTotal={plantTotal} />;
}
