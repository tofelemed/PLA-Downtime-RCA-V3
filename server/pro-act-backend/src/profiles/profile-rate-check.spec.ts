import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager, In, Not } from 'typeorm';
import { UnitProductRate } from './entities/unit-product-rate.entity';
import {
  assertProfileHasRates,
  PROFILE_WITHOUT_RATES,
} from './profile-rate-check';

const PROFILE = { id: 'profile-1', tenantId: 'tenant-a' };

function managerCounting(rates: number) {
  const count = jest.fn(() => Promise.resolve(rates));
  return { manager: { count } as unknown as EntityManager, count };
}

// B6 (owner 10 Dec 2026): a profile version without rates cannot be approved, the plan and accounting would have no rate
describe('profile approval needs a planning or sustained rate (B6)', () => {
  it('refuses with 422 PROFILE_WITHOUT_RATES when the version has neither', async () => {
    const { manager } = managerCounting(0);
    const error = await assertProfileHasRates(manager, PROFILE).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toEqual({
      code: PROFILE_WITHOUT_RATES,
      message: expect.stringContaining('planning or sustained rate') as string,
    });
  });

  it('counts the version’s own planning and sustained rates that are not retired, drafts included', async () => {
    const { manager, count } = managerCounting(1);
    await expect(
      assertProfileHasRates(manager, PROFILE),
    ).resolves.toBeUndefined();
    expect(count).toHaveBeenCalledWith(UnitProductRate, {
      where: {
        tenantId: 'tenant-a',
        profileId: 'profile-1',
        rateKind: In(['planning', 'sustained']),
        state: Not('retired'),
      },
    });
  });
});
