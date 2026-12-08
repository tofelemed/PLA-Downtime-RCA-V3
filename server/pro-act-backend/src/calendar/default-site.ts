import { EntityManager } from 'typeorm';
import { Site } from './entities/site.entity';

/** What a plant's default site is made from: the plant (tenant) row. */
export interface DefaultSiteSource {
  id: string;
  name?: string | null;
  organizationId?: string | null;
}

/**
 * Inserts the plant's default site (named after the plant) unless it already has one, and returns it. Shared by
 * the on-first-use path (`SitesService.defaultSite`) and plant creation, which runs it inside its transaction. No
 * zone or day start: the plant owns the zone (Task 1.4) and its first calendar version names the day (Task 1.5).
 */
export async function ensureDefaultSite(
  manager: EntityManager,
  plant: DefaultSiteSource,
  actorId: string | null = null,
): Promise<Site> {
  const sites = manager.getRepository(Site);
  const existing = await sites.findOne({
    where: { tenantId: plant.id, isDefault: true },
  });
  if (existing) return existing;
  await sites
    .createQueryBuilder()
    .insert()
    .values({
      tenantId: plant.id,
      organizationId: plant.organizationId ?? null,
      name: plant.name ?? 'Default site',
      isDefault: true,
      createdBy: actorId,
      updatedBy: actorId,
    })
    .orIgnore()
    .execute();
  return sites.findOneOrFail({
    where: { tenantId: plant.id, isDefault: true },
  });
}
