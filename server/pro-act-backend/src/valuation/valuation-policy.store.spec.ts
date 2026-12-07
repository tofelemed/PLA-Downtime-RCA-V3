import { EntityManager } from 'typeorm';
import { resolveValuationPolicy } from './valuation-policy.store';

const SCOPE = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  unitId: '22222222-2222-4222-8222-222222222222',
};

function managerWith(found: unknown) {
  const builder = {
    where: () => builder,
    andWhere: () => builder,
    orderBy: () => builder,
    addOrderBy: () => builder,
    getOne: () => Promise.resolve(found),
  };
  const query = jest.fn(() => Promise.resolve([]));
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => builder }),
    query,
  } as unknown as EntityManager;
  return { manager, query };
}

describe('resolveValuationPolicy (6.3b, C04): a run reads, it never seeds', () => {
  it('a plant without a valuation policy in force resolves to null and nothing is inserted', async () => {
    const { manager, query } = managerWith(null);
    await expect(
      resolveValuationPolicy(manager, SCOPE, new Date('2027-03-01T00:00:00Z')),
    ).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
  });
});
