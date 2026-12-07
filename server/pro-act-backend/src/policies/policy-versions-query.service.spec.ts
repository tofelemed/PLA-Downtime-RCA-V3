import { Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { PolicyVersionsQueryService } from './policy-versions-query.service';

jest.mock('./policy-scope-lock', () => ({
  ...jest.requireActual<object>('./policy-scope-lock'),
  policyInForce: () => Promise.resolve(null),
}));

const TENANT = 'tenant-a';

function context(scopeKind: 'tenant' | 'unit'): RequestContext {
  const id = scopeKind === 'tenant' ? TENANT : 'unit-1';
  return {
    userId: 'user-1',
    tenantId: TENANT,
    organizationId: null,
    legacyRole: 'Operator',
    roles: ['viewer'],
    scopes: [{ kind: scopeKind, id, role: 'viewer', tenantId: TENANT }],
    isSuperAdmin: false,
    correlationId: 'test',
  };
}

/** Records the predicates of every query builder the repository hands out. */
function serviceRecording(predicates: string[]): PolicyVersionsQueryService {
  const qb = {
    where: (sql: string) => (predicates.push(sql), qb),
    andWhere: (sql: string) => (predicates.push(sql), qb),
    orderBy: () => qb,
    getMany: () => Promise.resolve([]),
  };
  const rows = {
    manager: { query: () => Promise.resolve([]) },
    createQueryBuilder: () => qb,
  };
  return new PolicyVersionsQueryService(
    rows as unknown as Repository<AccountingPolicy>,
  );
}

describe('PolicyVersionsQueryService.current — drafts follow the unit scope of list and get', () => {
  it('a unit-restricted caller gets only drafts of its units, so a plant-wide draft is not listed', async () => {
    const predicates: string[] = [];
    await serviceRecording(predicates).current(context('unit'), {
      kind: 'coverage_gate',
    });
    expect(predicates).toContain('p.unitId IN (:...scopeUnitIds)');
  });

  it('a plant-wide caller is not narrowed', async () => {
    const predicates: string[] = [];
    await serviceRecording(predicates).current(context('tenant'), {
      kind: 'coverage_gate',
    });
    expect(predicates).not.toContain('p.unitId IN (:...scopeUnitIds)');
  });
});
