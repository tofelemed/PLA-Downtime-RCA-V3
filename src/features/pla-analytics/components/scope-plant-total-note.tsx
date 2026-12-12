import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { PlantTotalGlyph, PlantTotalNote } from './plant-total-note';

function useUnitCodes() {
  const units = useUnits();
  return useMemo(() => flattenPages(units.data?.pages).map((unit) => ({ id: unit.id, code: unit.code })), [units.data]);
}

function WithUnitCodes({ plantTotal }: { plantTotal: PlantTotalV2View }) {
  return <PlantTotalNote plantTotal={plantTotal} units={useUnitCodes()} />;
}

function GlyphWithUnitCodes({ plantTotal }: { plantTotal: PlantTotalV2View }) {
  return <PlantTotalGlyph plantTotal={plantTotal} units={useUnitCodes()} />;
}

const hasNote = (plantTotal: PlantTotalV2View | null | undefined): plantTotal is PlantTotalV2View =>
  Boolean(plantTotal && (plantTotal.leftOutUnitIds.length > 0 || plantTotal.countedFeedsCounted.length > 0));

/**
 * {@link PlantTotalNote} with the unit codes from the caller's units (5.7b). The units are read only when the note has
 * something to say (a unit left out, or a counted unit feeding another).
 */
export function ScopePlantTotalNote({ plantTotal }: { plantTotal: PlantTotalV2View | null | undefined }) {
  return hasNote(plantTotal) ? <WithUnitCodes plantTotal={plantTotal} /> : null;
}

/** The same note as a card's "!" after its title (owner P01 D4), one hover line; the units are read only when it has something to say. */
export function ScopePlantTotalGlyph({ plantTotal }: { plantTotal: PlantTotalV2View | null | undefined }) {
  return hasNote(plantTotal) ? <GlyphWithUnitCodes plantTotal={plantTotal} /> : null;
}
