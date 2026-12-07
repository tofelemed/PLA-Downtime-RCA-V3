import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { PolicyDecisionsService } from './policy-decisions.service';

// no version is in force in the double, so a draft prepared from none is never stale
jest.mock('./policy-scope-lock', () => ({
  ...jest.requireActual<object>('./policy-scope-lock'),
  policyInForce: () => Promise.resolve(null),
}));

const TENANT = 'tenant-a';
const AUTHOR = 'user-author';
const OTHER = 'user-other-manager';

/** A manager with a plant-wide grant (D06 manager_approver), possibly a SuperAdmin. */
function managerContext(userId: string, isSuperAdmin = false): RequestContext {
  return {
    userId,
    tenantId: TENANT,
    organizationId: null,
    legacyRole: isSuperAdmin ? 'SuperAdmin' : 'TenantAdmin',
    roles: ['manager_approver'],
    scopes: [
      {
        kind: 'tenant',
        id: TENANT,
        role: 'manager_approver',
        tenantId: TENANT,
      },
    ],
    isSuperAdmin,
    correlationId: 'test',
  };
}

/** A plant-wide pending draft of a plant-rule kind, created by `createdBy`. */
function draftRow(facts: {
  kind: string;
  createdBy: string | null;
}): Record<string, unknown> {
  return {
    id: 'row-1',
    tenantId: TENANT,
    policyKind: facts.kind,
    unitId: null,
    scopeKey: 'tenant',
    version: 2,
    body: {},
    effectiveFrom: new Date('2026-11-03T02:30:00Z'),
    effectiveTo: null,
    approvedBy: null,
    approvedAt: null,
    rejectedBy: null,
    rejectedAt: null,
    rejectionReason: null,
    basedOnId: null,
    requestedEffectiveFrom: null,
    backdateReason: null,
    notes: null,
    createdBy: facts.createdBy,
    updatedBy: facts.createdBy,
    rowVersion: 1,
  };
}

/** In-memory transaction manager holding the one row: reads copy it, updates change it, the audit insert is kept. */
function managerHolding(row: Record<string, unknown>): EntityManager {
  const qb = {
    where: () => qb,
    andWhere: () => qb,
    getOne: () => Promise.resolve({ ...row }),
  };
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => qb }),
    findOneByOrFail: () => Promise.resolve({ ...row }),
    query: () => Promise.resolve([]),
    insert: () => Promise.resolve({}),
    update: (_entity: unknown, _id: unknown, patch: object) => {
      Object.assign(row, patch);
      return Promise.resolve({});
    },
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
  };
  return manager as unknown as EntityManager;
}

/** A `PolicyDecisionsService` over a fresh manager double holding `row`. */
function decisionsWith(row: Record<string, unknown>): PolicyDecisionsService {
  const rows = { manager: managerHolding(row) };
  return new PolicyDecisionsService(
    rows as unknown as Repository<AccountingPolicy>,
  );
}

describe('PolicyDecisionsService — separation of duties (D-P6-2, owner N3 revised)', () => {
  it('only a SuperAdmin decides its own plant-rule draft; an author of any other role gets 403; another person and an authorless draft are not restricted', async () => {
    const own = () =>
      decisionsWith(draftRow({ kind: 'oee_policy', createdBy: AUTHOR }));
    await expect(
      own().approve(managerContext(AUTHOR), 'row-1'),
    ).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
    await expect(
      own().reject(managerContext(AUTHOR), 'row-1', 'Not needed'),
    ).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
    // the stored facts behind selfDecided
    await expect(
      own().approve(managerContext(AUTHOR, true), 'row-1'),
    ).resolves.toMatchObject({ createdBy: AUTHOR, approvedBy: AUTHOR });
    await expect(
      own().approve(managerContext(OTHER), 'row-1'),
    ).resolves.toMatchObject({ approvedBy: OTHER });
    await expect(
      decisionsWith(draftRow({ kind: 'oee_policy', createdBy: null })).approve(
        managerContext(OTHER),
        'row-1',
      ),
    ).resolves.toMatchObject({ approvedBy: OTHER });
  });

  it('a refused author leaves the draft pending', async () => {
    const row = draftRow({ kind: 'rca_policy', createdBy: AUTHOR });
    await expect(
      decisionsWith(row).approve(managerContext(AUTHOR), 'row-1'),
    ).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
    expect(row).toMatchObject({ approvedBy: null, approvedAt: null });
  });
});
