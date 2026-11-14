import {
  getMetadataArgsStorage,
  QueryRunner,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { PlanVersionsWindowIndex1794242531000 } from '../../database/migrations/1794242531000-PlanVersionsWindowIndex';
import { scopedQuery } from '../../common/query/scoped-query';
import { ProductionPlan } from '../../production-plan/production-plan.entity';
import { PlanVersion } from '../../plans/entities/plan-version.entity';
import { PlanPeriodGeneratorService } from '../../plans/plan-period-generator.service';
import { PlanVersionsService } from '../../plans/plan-versions.service';
import { keysetPage } from '../common/keyset-page';
import { PlansV2Service } from './plans-v2.service';

jest.mock('../../common/query/scoped-query', () => ({
  ...jest.requireActual<object>('../../common/query/scoped-query'),
  scopedQuery: jest.fn(),
}));
jest.mock('../common/keyset-page', () => ({ keysetPage: jest.fn() }));

const scopedMock = scopedQuery as jest.MockedFunction<typeof scopedQuery>;
const pageMock = keysetPage as jest.MockedFunction<typeof keysetPage>;

const CONTEXT = {
  userId: 'user-1',
  tenantId: 'tenant-a',
  organizationId: null,
  legacyRole: 'TenantAdmin',
  roles: ['manager_approver'],
  scopes: [
    {
      kind: 'tenant',
      id: 'tenant-a',
      role: 'manager_approver',
      tenantId: 'tenant-a',
    },
  ],
  isSuperAdmin: false,
  correlationId: 'test',
} as unknown as RequestContext;

const AT = new Date('2026-10-17T02:30:00Z');

function version(planId: string, number: number, state: string): PlanVersion {
  return {
    id: `${planId}-v${number}`,
    planId,
    version: number,
    scenarioId: 'scenario-1',
    unitId: 'unit-1',
    validFrom: AT,
    validTo: new Date('2026-10-18T02:30:00Z'),
    basis: 'quantity',
    headerTarget: '672',
    targetSource: 'generated',
    distribution: 'scheduled_capacity',
    approvalState: state,
    createdBy: 'user-2',
    approvedBy: null,
    approvedAt: null,
    supersedesVersionId: null,
    calendarVersionId: null,
    changeReason: null,
    manualTargets: null,
    periodsGeneratedAt: null,
    generationWarnings: [],
    generationError: null,
    rowVersion: 1,
    createdAt: AT,
    updatedAt: AT,
  } as unknown as PlanVersion;
}

const header = (id: string, currentVersion: number) =>
  ({ id, name: `plan ${id}`, currentVersion }) as unknown as ProductionPlan;

/** A query builder stub: chainable, `getMany` answers `rows`. */
function builder(rows: unknown[] = []): SelectQueryBuilder<PlanVersion> {
  const qb: Record<string, unknown> = {};
  for (const method of ['innerJoin', 'andWhere', 'select']) {
    qb[method] = jest.fn(() => qb);
  }
  qb.getMany = jest.fn(() => Promise.resolve(rows));
  return qb as unknown as SelectQueryBuilder<PlanVersion>;
}

function serviceWith(headers: ProductionPlan[]): PlansV2Service {
  const versions = {
    manager: { findBy: jest.fn(() => Promise.resolve(headers)) },
  } as unknown as Repository<PlanVersion>;
  return new PlansV2Service(
    versions,
    {} as PlanVersionsService,
    {} as PlanPeriodGeneratorService,
  );
}

describe('PlansV2Service.listPlans (page 33, owner D21)', () => {
  beforeEach(() => {
    scopedMock.mockReset();
    pageMock.mockReset();
  });

  it('lists plans newest window first: keyset descending on the window start, ties on the plan id (owner D25)', async () => {
    scopedMock.mockReturnValueOnce(builder()).mockReturnValueOnce(builder());
    pageMock.mockResolvedValue({ items: [], nextCursor: null });
    await serviceWith([]).listPlans(CONTEXT, { limit: 20, cursor: 'c1' });
    expect(pageMock).toHaveBeenCalledWith(expect.anything(), {
      alias: 'v',
      property: 'validFrom',
      tiebreak: 'planId',
      direction: 'DESC',
      cursor: 'c1',
      limit: 20,
    });
  });

  it('names the version in force: the approved version, null without one', async () => {
    const approvedOfFirst = { planId: 'p1', version: 1 };
    scopedMock
      .mockReturnValueOnce(builder())
      .mockReturnValueOnce(builder([approvedOfFirst]));
    pageMock.mockResolvedValue({
      items: [version('p1', 2, 'draft'), version('p2', 1, 'draft')],
      nextCursor: null,
    });
    const list = await serviceWith([
      header('p1', 2),
      header('p2', 1),
    ]).listPlans(CONTEXT, { limit: 20 });
    expect(
      list.items.map((plan) => [
        plan.id,
        plan.currentVersion,
        plan.inForceVersion,
      ]),
    ).toEqual([
      ['p1', 2, 1],
      ['p2', 1, null],
    ]);
  });

  it('reads no in-force versions for an empty page', async () => {
    scopedMock.mockReturnValueOnce(builder());
    pageMock.mockResolvedValue({ items: [], nextCursor: null });
    const list = await serviceWith([]).listPlans(CONTEXT, { limit: 20 });
    expect(list.items).toEqual([]);
    expect(scopedMock).toHaveBeenCalledTimes(1);
  });
});

describe('PlansV2Service.inForceVersionOf', () => {
  beforeEach(() => scopedMock.mockReset());

  it('answers the approved version number of the plan, or null', async () => {
    scopedMock.mockReturnValueOnce(builder([{ planId: 'p1', version: 3 }]));
    await expect(serviceWith([]).inForceVersionOf(CONTEXT, 'p1')).resolves.toBe(
      3,
    );
    scopedMock.mockReturnValueOnce(builder([]));
    await expect(
      serviceWith([]).inForceVersionOf(CONTEXT, 'p1'),
    ).resolves.toBeNull();
  });
});

describe('the plans list order has its index (owner D25, UI review 33.1)', () => {
  const sent = async (step: 'up' | 'down') => {
    const statements: string[] = [];
    const runner = {
      query: (sql: string) => {
        statements.push(sql);
        return Promise.resolve();
      },
    } as unknown as QueryRunner;
    await new PlanVersionsWindowIndex1794242531000()[step](runner);
    return statements;
  };

  it('the migration indexes (tenant, window start, plan) and down drops it', async () => {
    expect(await sent('up')).toEqual([
      'CREATE INDEX "IDX_plan_versions_tenant_window" ON "plan_versions" ("tenant_id", "valid_from", "plan_id")',
    ]);
    expect(await sent('down')).toEqual([
      'DROP INDEX "public"."IDX_plan_versions_tenant_window"',
    ]);
  });

  it('the entity declares the same index, so the schema matches the metadata', () => {
    const index = getMetadataArgsStorage().indices.find(
      (item) =>
        item.target === PlanVersion &&
        item.name === 'IDX_plan_versions_tenant_window',
    );
    expect(index?.columns).toEqual(['tenantId', 'validFrom', 'planId']);
  });
});
