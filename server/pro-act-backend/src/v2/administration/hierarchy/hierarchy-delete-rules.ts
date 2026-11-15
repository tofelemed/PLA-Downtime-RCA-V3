import { ObjectLiteral, Repository } from 'typeorm';
import { RequestContext } from '../../../common/context/request-context';

/**
 * Whether the caller may delete an organization or plant, and in a few words why not (UI review 44.1). The rule is
 * the one `deleteOrganization` / `deletePlant` enforce, said before the click: super administrators only, an
 * organization without plants, a plant without units or users that is not the plant the caller works in.
 */
export interface DeleteFlags {
  canDelete: boolean;
  /** why a super administrator cannot delete this record, else null (also null for every other role) */
  deleteBlockedReason: string | null;
}

export const DELETE_BLOCKED = {
  organizationHasPlants: 'Has plants.',
  plantInUse: 'Has units or users.',
  plantSelected: 'Selected in the header.',
} as const;

const ALLOWED: DeleteFlags = { canDelete: true, deleteBlockedReason: null };
const NOT_PERMITTED: DeleteFlags = {
  canDelete: false,
  deleteBlockedReason: null,
};
const blocked = (reason: string): DeleteFlags => ({
  canDelete: false,
  deleteBlockedReason: reason,
});

export function organizationDeleteFlags(
  isSuperAdmin: boolean,
  plantCount: number,
): DeleteFlags {
  if (!isSuperAdmin) return NOT_PERMITTED;
  return plantCount > 0
    ? blocked(DELETE_BLOCKED.organizationHasPlants)
    : ALLOWED;
}

export interface PlantUsage {
  units: number;
  users: number;
}

export function plantDeleteFlags(
  context: Pick<RequestContext, 'isSuperAdmin' | 'tenantId'>,
  plantId: string,
  usage: PlantUsage,
): DeleteFlags {
  if (!context.isSuperAdmin) return NOT_PERMITTED;
  if (usage.units > 0 || usage.users > 0)
    return blocked(DELETE_BLOCKED.plantInUse);
  if (plantId === context.tenantId)
    return blocked(DELETE_BLOCKED.plantSelected);
  return ALLOWED;
}

/** Rows per key in one grouped query (plants per organization, units or users per plant); keys without rows are absent. */
export async function countsBy<T extends ObjectLiteral>(
  repository: Repository<T>,
  column: string,
  ids: readonly string[],
): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await repository
    .createQueryBuilder('r')
    .select(`r.${column}`, 'key')
    .addSelect('COUNT(*)', 'count')
    .where(`r.${column} IN (:...ids)`, { ids: [...ids] })
    .groupBy(`r.${column}`)
    .getRawMany<{ key: string; count: string }>();
  return new Map(rows.map((row) => [row.key, Number(row.count)]));
}
