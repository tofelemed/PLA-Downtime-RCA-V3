import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import type { CardNotice } from './card-notice';

/** The units a plant-total note names, by their code. */
export type UnitCodes = ReadonlyArray<{ id: string; code: string }>;

const verb = (ids: readonly string[], one: string, many: string) => (ids.length === 1 ? one : many);

/**
 * The left-out sentence (fix wave 8): "feeds" only for units upstream of a counted unit in the flow map (their loss
 * shows downstream); a downstream or unconnected unit is only "not added".
 */
export function leftOutText(plantTotal: PlantTotalV2View, names: (ids: readonly string[]) => string): string {
  const upstream = new Set(plantTotal.upstreamUnitIds ?? []);
  const feeding = plantTotal.leftOutUnitIds.filter((id) => upstream.has(id));
  const others = plantTotal.leftOutUnitIds.filter((id) => !upstream.has(id));
  const them = plantTotal.countedUnitIds.length === 1 ? 'it' : 'them';
  return [
    `Plant total counts ${names(plantTotal.countedUnitIds)}.`,
    feeding.length > 0 && `${names(feeding)} ${verb(feeding, 'feeds', 'feed')} ${them} and ${verb(feeding, 'is', 'are')} not added.`,
    others.length > 0 && `${names(others)} ${verb(others, 'is', 'are')} not added.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** "EXT1 feeds another counted unit: check 'Counts in plant total'." — the warning of a counted unit that feeds another (S-c). */
export const feedsText = (code: string) => `${code} feeds another counted unit: check 'Counts in plant total'.`;

/** The whole note as one line: the left-out sentence, then each feeding unit's warning; null when there is nothing to say. */
export function plantTotalText(plantTotal: PlantTotalV2View | null | undefined, units: UnitCodes): string | null {
  if (!plantTotal) return null;
  const { leftOutUnitIds, countedFeedsCounted } = plantTotal;
  if (leftOutUnitIds.length === 0 && countedFeedsCounted.length === 0) return null;
  const codeOf = (id: string) => units.find((unit) => unit.id === id)?.code ?? id;
  const names = (ids: readonly string[]) => ids.map(codeOf).join(', ');
  return [leftOutUnitIds.length > 0 ? leftOutText(plantTotal, names) : null, ...countedFeedsCounted.map((id) => feedsText(codeOf(id)))].filter(Boolean).join(' ');
}

/**
 * The note as one of a card's notices (owner 13 Dec 2026: one "!" per card), named with units the caller already has
 * (the Event Hub environment's, which carry the codes); null when it has nothing to say.
 */
export function plantTotalNotice(plantTotal: PlantTotalV2View | null | undefined, units: UnitCodes): CardNotice | null {
  const text = plantTotalText(plantTotal, units);
  return text ? { text, testId: 'plant-total-note' } : null;
}
