import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { PolicyDecisionsService } from './policy-decisions.service';

// by default no version is in force in the double, so a draft prepared from none is never stale
const inForce = jest.fn<Promise<unknown>, unknown[]>();
jest.mock('./policy-scope-lock', () => ({
  ...jest.requireActual<object>('./policy-scope-lock'),
  policyInForce: (...args: unknown[]) => inForce(...args),
}));

beforeEach(() => inForce.mockResolvedValue(null));

const TENANT = 'tenant-a';
const AUTHOR = 'user-author';
const OTHER = 'user-other-manager';
const ADOPTER = 'user-adopter';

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
  unitId?: string;
  body?: object;
}): Record<string, unknown> {
  return {
    id: 'row-1',
    tenantId: TENANT,
    policyKind: facts.kind,
    unitId: facts.unitId ?? null,
    scopeKey: facts.unitId ?? 'tenant',
    version: 2,
    body: facts.body ?? {},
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

/** SQL and parameters the double received, and the audit rows it inserted. */
interface Recorded {
  queries: Array<{ sql: string; params: unknown[] }>;
  audit: Array<Record<string, unknown>>;
}

/** Budgets `user-author` wrote, as the budget-author read sees them. */
const AUTHORED_BUDGETS = new Set(['budget-1']);

/** Whether an approved version of the kind exists already (the `policyStart` read). */
let hasApproved = false;

/** Answers of the raw queries: the unit row of `requireUnitRole`, the budget-author read, else nothing. */
function answer(sql: string, params: unknown[]): unknown[] {
  if (sql.includes('FROM "units"')) return [{ id: params[0], siteId: null }];
  if (sql.includes("IN ($3, 'tenant')")) return hasApproved ? [{}] : [];
  if (!sql.includes('"uncertainty_budgets"')) return [];
  const [, ids, user] = params as [string, string[], string];
  return user === AUTHOR && ids.some((id) => AUTHORED_BUDGETS.has(id))
    ? [{}]
    : [];
}

/** In-memory transaction manager holding the one row: reads copy it, updates change it, the audit insert is kept. */
function managerHolding(
  row: Record<string, unknown>,
  recorded: Recorded,
): EntityManager {
  const qb = {
    where: () => qb,
    andWhere: () => qb,
    getOne: () => Promise.resolve({ ...row }),
  };
  const manager = {
    getRepository: () => ({ createQueryBuilder: () => qb }),
    findOneByOrFail: () => Promise.resolve({ ...row }),
    query: (sql: string, params: unknown[] = []) => {
      recorded.queries.push({ sql, params });
      return Promise.resolve(answer(sql, params));
    },
    insert: (_entity: unknown, rows: Array<Record<string, unknown>>) => {
      recorded.audit.push(...rows);
      return Promise.resolve({});
    },
    update: (_entity: unknown, _id: unknown, patch: object) => {
      Object.assign(row, patch);
      return Promise.resolve({});
    },
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
  };
  return manager as unknown as EntityManager;
}

/** A `PolicyDecisionsService` over a fresh manager double holding `row`; `recorded` collects what it saw. */
function decisionsWith(
  row: Record<string, unknown>,
  recorded: Recorded = { queries: [], audit: [] },
): PolicyDecisionsService {
  const rows = { manager: managerHolding(row, recorded) };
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

describe('PolicyDecisionsService — tolerance justified by an uncertainty budget (SME E4)', () => {
  const tolerance = (body: object) =>
    draftRow({ kind: 'reconciliation_tolerance', createdBy: ADOPTER, body });

  it("refuses the budget's author 403 SEPARATION_OF_DUTIES, from the body or the bridge limits; the draft stays pending", async () => {
    for (const body of [
      { mode: 'absolute', value: 2.4, uncertaintyBudgetId: 'budget-1' },
      {
        mode: 'zero',
        value: 0,
        bridgeLimits: { uncertaintyBudgetId: 'budget-1' },
      },
    ]) {
      const row = tolerance(body);
      await expect(
        decisionsWith(row).approve(managerContext(AUTHOR), 'row-1'),
      ).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
      expect(row).toMatchObject({ approvedBy: null, approvedAt: null });
    }
  });

  it('a SuperAdmin author and any other approver may approve; the read is tenant-scoped', async () => {
    const body = {
      mode: 'absolute',
      value: 2.4,
      uncertaintyBudgetId: 'budget-1',
    };
    await expect(
      decisionsWith(tolerance(body)).approve(
        managerContext(AUTHOR, true),
        'row-1',
      ),
    ).resolves.toMatchObject({ approvedBy: AUTHOR });
    const recorded: Recorded = { queries: [], audit: [] };
    await expect(
      decisionsWith(tolerance(body), recorded).approve(
        managerContext(OTHER),
        'row-1',
      ),
    ).resolves.toMatchObject({ approvedBy: OTHER });
    const read = recorded.queries.find((q) =>
      q.sql.includes('"uncertainty_budgets"'),
    );
    expect(read?.params).toEqual([TENANT, ['budget-1'], OTHER]);
  });

  it('rejecting such a draft is not restricted (the rule guards putting it in force)', async () => {
    const body = {
      mode: 'absolute',
      value: 2.4,
      uncertaintyBudgetId: 'budget-1',
    };
    await expect(
      decisionsWith(tolerance(body)).reject(
        managerContext(AUTHOR),
        'row-1',
        'Budget under review',
      ),
    ).resolves.toMatchObject({ rejectedBy: AUTHOR });
  });
});

describe('PolicyDecisionsService — decision rules (M8)', () => {
  it('409 STALE_DRAFT when the version in force is not the one the draft was prepared from', async () => {
    inForce.mockResolvedValue({ id: 'v-newer', version: 3 });
    const row = draftRow({ kind: 'oee_policy', createdBy: AUTHOR });
    await expect(
      decisionsWith(row).approve(managerContext(OTHER), 'row-1'),
    ).rejects.toMatchObject({ response: { code: 'STALE_DRAFT' } });
    expect(row).toMatchObject({ approvedAt: null });
  });

  it("a kind's first approval takes effect from the plant's beginning, a later one now", async () => {
    const row = draftRow({ kind: 'oee_policy', createdBy: AUTHOR });
    await decisionsWith(row).approve(managerContext(OTHER), 'row-1');
    expect(row.effectiveFrom).toEqual(new Date(0));

    hasApproved = true;
    const later = draftRow({ kind: 'oee_policy', createdBy: AUTHOR });
    await decisionsWith(later).approve(managerContext(OTHER), 'row-1');
    hasApproved = false;
    expect(later.effectiveFrom).toEqual(later.approvedAt);
  });

  it('the close UPDATE ends only approved versions, so other pending drafts keep effective_to NULL', async () => {
    const recorded: Recorded = { queries: [], audit: [] };
    await decisionsWith(
      draftRow({ kind: 'oee_policy', createdBy: AUTHOR }),
      recorded,
    ).approve(managerContext(OTHER), 'row-1');
    const close = recorded.queries.find((q) =>
      q.sql.includes('UPDATE "accounting_policies"'),
    );
    expect(close?.sql).toContain('"approved_at" IS NOT NULL');
  });

  it('a version of a kind outside the plant-rule registry is 404', async () => {
    await expect(
      decisionsWith(
        draftRow({ kind: 'loss_accounting', createdBy: AUTHOR }),
      ).approve(managerContext(OTHER), 'row-1'),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('a unit draft takes the plant scope lock first, then its own', async () => {
    const recorded: Recorded = { queries: [], audit: [] };
    await decisionsWith(
      draftRow({ kind: 'oee_policy', createdBy: AUTHOR, unitId: 'unit-1' }),
      recorded,
    ).approve(managerContext(OTHER), 'row-1');
    const locks = recorded.queries
      .filter((q) => q.sql.includes('pg_advisory_xact_lock'))
      .map((q) => q.params[0]);
    expect(locks).toEqual([
      `accounting_policies:${TENANT}:oee_policy:tenant`,
      `accounting_policies:${TENANT}:oee_policy:unit-1`,
    ]);
  });

  it('a plant draft takes only the plant lock', async () => {
    const recorded: Recorded = { queries: [], audit: [] };
    await decisionsWith(
      draftRow({ kind: 'oee_policy', createdBy: AUTHOR }),
      recorded,
    ).approve(managerContext(OTHER), 'row-1');
    const locks = recorded.queries.filter((q) =>
      q.sql.includes('pg_advisory_xact_lock'),
    );
    expect(locks).toHaveLength(1);
  });

  it('the audit row marks a SuperAdmin self-approval (selfDecided), and nobody else', async () => {
    const self: Recorded = { queries: [], audit: [] };
    await decisionsWith(
      draftRow({ kind: 'oee_policy', createdBy: AUTHOR }),
      self,
    ).approve(managerContext(AUTHOR, true), 'row-1');
    expect(self.audit[0]).toMatchObject({
      detail: expect.objectContaining({ selfDecided: true }) as unknown,
    });
    const other: Recorded = { queries: [], audit: [] };
    await decisionsWith(
      draftRow({ kind: 'oee_policy', createdBy: AUTHOR }),
      other,
    ).approve(managerContext(OTHER), 'row-1');
    expect(other.audit[0]).toMatchObject({
      detail: expect.objectContaining({ selfDecided: false }) as unknown,
    });
  });
});
