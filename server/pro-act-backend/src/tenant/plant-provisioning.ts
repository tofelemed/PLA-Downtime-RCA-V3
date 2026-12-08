import { EntityManager } from 'typeorm';
import { ensureDefaultSite } from '../calendar/default-site';
import { seedPlantPolicyDrafts } from '../policies/plant-policy-seeds';
import { Tenant } from './tenant.entity';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs inside the plant-creation transaction: the plant's default site (named after the plant; the zone is the
 * plant's own) and a draft of every plant rule under the creator's name (C04, owner N4), which a person signs off
 * before it applies. No role is granted: an organization administrator reaches every plant of its
 * organization (`maySelectTenant`, DECISIONS 2026-10-22).
 */
export async function provisionPlant(
  manager: EntityManager,
  plant: Tenant,
  createdBy: string | null,
): Promise<void> {
  const creator = uuidOrNull(createdBy);
  await ensureDefaultSite(manager, plant, creator);
  await seedPlantPolicyDrafts(manager, {
    tenantId: plant.id,
    createdBy: creator,
    at: new Date(),
  });
}

function uuidOrNull(value: string | null): string | null {
  return value && UUID.test(value) ? value : null;
}
