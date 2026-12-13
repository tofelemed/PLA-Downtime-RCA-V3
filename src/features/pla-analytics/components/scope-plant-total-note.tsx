import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { NoticesGlyph } from './notices-glyph';
import { PlantTotalGlyph, PlantTotalNote, PlantTotalNotices } from './plant-total-note';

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

interface ScopeNoticesProps {
  plantTotal: PlantTotalV2View | null | undefined;
  /** the card's own notices, before the plant-total note */
  lines: readonly string[];
  testId?: string;
}

function NoticesWithUnitCodes({ plantTotal, lines, testId }: ScopeNoticesProps & { plantTotal: PlantTotalV2View }) {
  return <PlantTotalNotices plantTotal={plantTotal} units={useUnitCodes()} lines={lines} testId={testId} />;
}

/**
 * A card's ONE "!" (owner 13 Dec 2026, round 2): its own notices and the plant-total note, one hover line each; the
 * units are read only when the plant total has something to say.
 */
export function ScopePlantTotalNotices({ plantTotal, lines, testId }: ScopeNoticesProps) {
  if (hasNote(plantTotal)) return <NoticesWithUnitCodes plantTotal={plantTotal} lines={lines} testId={testId} />;
  return <NoticesGlyph lines={lines} testId={testId} />;
}
