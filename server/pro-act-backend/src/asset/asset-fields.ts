import { Asset } from './asset.entity';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';

const INSTANT_FIELDS = [
  'installationDate',
  'lastMaintenanceDate',
  'nextMaintenanceDate',
] as const;
type InstantField = (typeof INSTANT_FIELDS)[number];

/**
 * Entity fields of a v1 asset body. The instants arrive as validated RFC 3339 strings (`@IsInstant`, R4) and
 * become Dates; null clears one, an absent one stays absent. The other fields pass through unchanged.
 */
export function assetFieldsOf(
  body: CreateAssetDto | UpdateAssetDto,
): Partial<Asset> {
  const {
    installationDate,
    lastMaintenanceDate,
    nextMaintenanceDate,
    ...rest
  } = body;
  const given: Record<InstantField, string | null | undefined> = {
    installationDate,
    lastMaintenanceDate,
    nextMaintenanceDate,
  };
  const instants: Partial<Record<InstantField, Date | null>> = {};
  for (const field of INSTANT_FIELDS) {
    const value = given[field];
    if (value !== undefined)
      instants[field] = value === null ? null : new Date(value);
  }
  return { ...rest, ...instants };
}
