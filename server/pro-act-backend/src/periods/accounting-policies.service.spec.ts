import { EntityManager } from 'typeorm';
import { RCA_POLICY_DEFAULT } from '../domain/rca/rca-policy';
import { AccountingPoliciesService } from './accounting-policies.service';
import { AccountingPolicy } from './entities/accounting-policy.entity';

interface ManagerDouble extends EntityManager {
  queries: string[];
}

/** An EntityManager double: every query builder answers `rows[0]` (or null); every SQL text is recorded. */
function managerDouble(options: {
  rows: Partial<AccountingPolicy>[];
}): ManagerDouble {
  const queries: string[] = [];
  const builder = {
    where: () => builder,
    andWhere: () => builder,
    orderBy: () => builder,
    addOrderBy: () => builder,
    getOne: () => {
      queries.push('SELECT FROM accounting_policies');
      return Promise.resolve(options.rows[0] ?? null);
    },
  };
  const double = {
    queries,
    getRepository: () => ({ createQueryBuilder: () => builder }),
    query: (sql: string) => {
      queries.push(sql);
      return Promise.resolve([]);
    },
  };
  return double as unknown as ManagerDouble;
}

const SCOPE = { tenantId: 't', unitId: 'u' };

describe('AccountingPoliciesService (C04, owner N4)', () => {
  it('inForce never inserts: no approved row → 422 POLICY_NOT_APPROVED and no INSERT query', async () => {
    const manager = managerDouble({ rows: [] });
    await expect(
      new AccountingPoliciesService().resolveRca(manager, SCOPE, new Date()),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_NOT_APPROVED',
        details: { kind: 'rca_policy' },
      },
    });
    expect(manager.queries.filter((q) => /INSERT/i.test(q))).toEqual([]);
    // the lookup, and why it found nothing
    expect(manager.queries).toHaveLength(2);
  });

  it('the engine resolution names the first kind not configured, with the unit, and the message names the rule', async () => {
    const manager = managerDouble({ rows: [] });
    await expect(
      new AccountingPoliciesService().resolveEngine(manager, SCOPE, new Date()),
    ).rejects.toMatchObject({
      status: 422,
      response: {
        code: 'POLICY_NOT_APPROVED',
        message:
          'OEE rules is not configured: no approved version is in force. Sign off a version in Plant settings.',
        details: { kind: 'oee_policy', unitId: 'u' },
      },
    });
    expect(manager.queries.filter((q) => /INSERT/i.test(q))).toEqual([]);
  });

  it('an approved row in force resolves as before', async () => {
    const row = {
      id: 'p1',
      policyKind: 'rca_policy' as const,
      version: 3,
      body: { ...RCA_POLICY_DEFAULT },
    };
    const resolved = await new AccountingPoliciesService().resolveRca(
      managerDouble({ rows: [row] }),
      SCOPE,
      new Date(),
    );
    expect(resolved).toMatchObject({ id: 'p1', version: 3 });
  });
});
