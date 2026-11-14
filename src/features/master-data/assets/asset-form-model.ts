import type { MasterAssetView } from '../api/master-data-types';
import { requiredText, textOrNull, type FieldErrors } from '../model/field-errors';

export interface AssetDraft {
  code: string;
  name: string;
  unitId: string;
  description: string;
  assetType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  criticality: string;
  status: string;
  location: string;
}

export interface AssetBody {
  code: string;
  name: string;
  unitId: string;
  description: string | null;
  assetType: string | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  criticality: string | null;
  status: string | null;
  location: string | null;
}

/** A new asset's starting classification (ruling 12, Ask 47.1): type and operating status only; criticality is not set. */
const NEW_ASSET: AssetDraft = {
  code: '',
  name: '',
  unitId: '',
  description: '',
  assetType: 'Equipment',
  manufacturer: '',
  model: '',
  serialNumber: '',
  criticality: '',
  status: 'Active',
  location: '',
};

const text = (value: string | null | undefined): string => value ?? '';

/**
 * The form's draft. An existing asset opens with exactly its stored values: a stored null reads '' ("Not set") and stays
 * empty on save (page 47 ruling 12: the type sets micro-stop thresholds, the criticality the RCA triggers). Only a new
 * asset starts from `NEW_ASSET`.
 */
export function assetDraftOf(asset: MasterAssetView | null, unitId = ''): AssetDraft {
  if (!asset) return { ...NEW_ASSET, unitId };
  return {
    code: asset.code,
    name: asset.name,
    unitId: asset.unitId,
    description: text(asset.description),
    assetType: text(asset.assetType),
    manufacturer: text(asset.manufacturer),
    model: text(asset.model),
    serialNumber: text(asset.serialNumber),
    criticality: text(asset.criticality),
    status: text(asset.status),
    location: text(asset.location),
  };
}

export function validateAsset(draft: AssetDraft): FieldErrors {
  return {
    name: requiredText(draft.name, 'Name'),
    code: requiredText(draft.code, 'Code'),
    unitId: draft.unitId ? undefined : 'Choose the unit the asset belongs to.',
  };
}

export function assetBodyOf(draft: AssetDraft): AssetBody {
  return {
    code: draft.code.trim(),
    name: draft.name.trim(),
    unitId: draft.unitId,
    description: textOrNull(draft.description),
    assetType: textOrNull(draft.assetType),
    manufacturer: textOrNull(draft.manufacturer),
    model: textOrNull(draft.model),
    serialNumber: textOrNull(draft.serialNumber),
    criticality: textOrNull(draft.criticality),
    status: textOrNull(draft.status),
    location: textOrNull(draft.location),
  };
}
