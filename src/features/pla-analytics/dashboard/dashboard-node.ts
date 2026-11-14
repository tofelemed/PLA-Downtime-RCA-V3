import type { PlantSelection } from '@/contexts/PlantSelectionContext';

export interface NodeNames {
  plantName: string;
  /** the name of a unit id (the header's unit, or the chosen asset's unit) */
  unitName: (id: string) => string;
}

/** The header's hierarchy node in words (page 39 ruling 2): "HDPE plant · whole plant", the unit, or "<asset> · <unit>". */
export function dashboardNodeText(selection: PlantSelection | null, { plantName, unitName }: NodeNames): string {
  const asset = selection?.asset;
  if (asset) return `${asset.name} · ${selection?.unit?.name ?? unitName(asset.unitId)}`;
  if (selection?.unit) return selection.unit.name;
  return `${plantName} · whole plant`;
}

/** The one note under the band, when it applies (ruling 3): the organization note, or the asset's unit note. */
export function dashboardNoteText(selection: PlantSelection | null, names: NodeNames & { orgOnly: boolean }): string | null {
  if (names.orgOnly) return `Organization-wide figures are not available yet: showing ${names.plantName}.`;
  const asset = selection?.asset;
  if (!asset) return null;
  const unit = selection?.unit?.name ?? names.unitName(asset.unitId);
  return `OEE, production and downtime are reported per unit: they show ${unit}, the selected asset's unit.`;
}
