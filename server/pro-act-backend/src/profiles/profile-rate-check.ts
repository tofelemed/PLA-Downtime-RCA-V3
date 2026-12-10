import { EntityManager, In, Not } from 'typeorm';
import { UnitProductRate } from './entities/unit-product-rate.entity';
import { invalid } from './profile-errors';

/** 422 code: the profile version has no planning or sustained rate (owner 10 Dec 2026, B6). */
export const PROFILE_WITHOUT_RATES = 'PROFILE_WITHOUT_RATES';

/** the rate kinds a plan target and the accounting's capacity read; one of them must exist to approve */
const NEEDED_KINDS = ['planning', 'sustained'];

/**
 * Refuses (422 PROFILE_WITHOUT_RATES) to approve a profile version with no planning or sustained rate of its own in any
 * state but retired: drafts count, they are approved separately; rates carried over on a supersede count once written.
 */
export async function assertProfileHasRates(
  manager: EntityManager,
  profile: { id: string; tenantId: string },
): Promise<void> {
  const rates = await manager.count(UnitProductRate, {
    where: {
      tenantId: profile.tenantId,
      profileId: profile.id,
      rateKind: In(NEEDED_KINDS),
      state: Not('retired'),
    },
  });
  if (rates > 0) return;
  throw invalid(
    PROFILE_WITHOUT_RATES,
    'add a planning or sustained rate to this profile version before approving it',
  );
}
