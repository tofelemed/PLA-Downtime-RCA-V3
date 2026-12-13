import { EntityManager } from 'typeorm';
import { RCA_POLICY_DEFAULT } from '../domain/rca/rca-policy';
import { AccountingPoliciesService } from './accounting-policies.service';
import { AccountingPolicy } from './entities/accounting-policy.entity';
import {
  COVERAGE_GATE_DEFAULT,
  SOURCE_AUTHORITY_DEFAULT,
} from './policy-bodies';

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

  it('source priority without an approved version: the default applies, recorded as no version (MQTT simplification)', async () => {
    const gate = row('g1', 'coverage_gate', { ...COVERAGE_GATE_DEFAULT });
    const service = new AccountingPoliciesService();
    const manager = byKind({ coverage_gate: gate });
    const resolved = await service.resolve(manager, SCOPE, new Date());
    expect(resolved.sourceAuthority).toEqual(SOURCE_AUTHORITY_DEFAULT);
    expect(resolved.sourceAuthorityId).toBeNull();
    expect(resolved.refs).toEqual([
      { id: 'g1', kind: 'coverage_gate', version: 1 },
    ]);
    expect(
      await service.sourceAuthorityId(manager, SCOPE, new Date()),
    ).toBeNull();
  });

  it('an approved source priority version still wins (stored periods recalculate as before)', async () => {
    const authority = row('a1', 'source_authority', {
      ...SOURCE_AUTHORITY_DEFAULT,
      primarySource: 'manual',
    });
    const manager = byKind({
      coverage_gate: row('g1', 'coverage_gate', { ...COVERAGE_GATE_DEFAULT }),
      source_authority: authority,
    });
    const resolved = await new AccountingPoliciesService().resolve(
      manager,
      SCOPE,
      new Date(),
    );
    expect(resolved.sourceAuthority.primarySource).toBe('manual');
    expect(resolved.sourceAuthorityId).toBe('a1');
    expect(resolved.refs.map((r) => r.kind)).toEqual([
      'coverage_gate',
      'source_authority',
    ]);
  });

  it('the coverage gate still needs an approved version', async () => {
    await expect(
      new AccountingPoliciesService().resolve(byKind({}), SCOPE, new Date()),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_NOT_APPROVED',
        details: { kind: 'coverage_gate' },
      },
    });
  });
});

function row(id: string, policyKind: string, body: object) {
  return { id, policyKind, version: 1, body } as unknown as AccountingPolicy;
}

/** A double whose query builder answers the row of the kind named in `where` (null when none). */
function byKind(rows: Record<string, AccountingPolicy>): EntityManager {
  let kind = '';
  const builder = {
    where: (_sql: string, params: { kind: string }) => {
      kind = params.kind;
      return builder;
    },
    andWhere: () => builder,
    orderBy: () => builder,
    addOrderBy: () => builder,
    getOne: () => Promise.resolve(rows[kind] ?? null),
  };
  return {
    getRepository: () => ({ createQueryBuilder: () => builder }),
    query: () => Promise.resolve([]),
  } as unknown as EntityManager;
}
