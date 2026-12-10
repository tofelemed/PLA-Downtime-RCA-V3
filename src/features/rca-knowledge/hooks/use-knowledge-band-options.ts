import { useMemo } from 'react';
import { useAssetDirectory } from '@/api/v2/queries/assets';
import { useCodeLibrary } from '@/api/v2/queries/reference-data';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useUnitNames } from '@/features/rca/use-unit-names';
import { ALL, type BandNames } from '../model/knowledge-filters';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** A band select's choices: the values in order (the first is "all") and their words. */
export interface BandChoices {
  values: readonly string[];
  labelOf: (value: string) => string;
}

export interface KnowledgeBandOptions {
  units: BandChoices;
  assets: BandChoices;
  reasons: BandChoices;
  /** the words the phone button reads */
  names: BandNames;
  /** the unit an asset belongs to, so another unit clears it (page 24 ruling 4) */
  assetUnitOf: (assetId: string) => string | undefined;
}

type Option = { value: string; label: string };

/**
 * "All …" then the options. A value without a word yet (its directory still loading) reads `one` ("1 asset"), never
 * its id; `named` holds every option that can be named, `shown` the ones offered.
 */
function choicesOf(words: { all: string; one: string }, shown: readonly Option[], named: readonly Option[] = shown): BandChoices {
  const labels = new Map(named.map((option) => [option.value, option.label]));
  return { values: [ALL, ...shown.map((option) => option.value)], labelOf: (value) => (value === ALL ? words.all : (labels.get(value) ?? words.one)) };
}

/** The plant's active assets by name (as `useAssetOptions`), those of the chosen unit when one is chosen (ruling 4). */
function useAssetChoices(unitId: string) {
  const { assets } = useAssetDirectory();
  return useMemo(() => {
    const active = assets.filter((asset) => asset.retiredAt === null && asset.name);
    const units = new Map(active.map((asset) => [asset.id, asset.unitId]));
    const named = active.map((asset) => ({ value: asset.id, label: asset.name }));
    const shown = named.filter((option) => unitId === ALL || units.get(option.value) === unitId);
    return { choices: choicesOf({ all: 'All assets', one: '1 asset' }, shown, named), unitOf: (assetId: string) => units.get(assetId) };
  }, [assets, unitId]);
}

/** Units, assets and reason codes of the knowledge band, from the shared directories (names, never ids). */
export function useKnowledgeBandOptions(unitId: string): KnowledgeBandOptions {
  const { units, unitName } = useUnitNames();
  const reasons = useCodeLibrary('reason-codes');
  const assets = useAssetChoices(unitId);
  const unitChoices = useMemo(() => choicesOf({ all: 'All units', one: 'Unknown unit' }, units.map((unit) => ({ value: unit.id, label: unit.name }))), [units]);
  const reasonChoices = useMemo(
    () => choicesOf({ all: 'All reason codes', one: '1 reason code' }, flattenPages(reasons.data?.pages).map((code) => ({ value: code.id, label: codeNameLabel(code) }))),
    [reasons.data],
  );
  return useMemo(
    () => ({
      units: unitChoices,
      assets: assets.choices,
      reasons: reasonChoices,
      names: { unit: unitName, asset: assets.choices.labelOf, reason: reasonChoices.labelOf },
      assetUnitOf: assets.unitOf,
    }),
    [unitChoices, assets, reasonChoices, unitName],
  );
}
