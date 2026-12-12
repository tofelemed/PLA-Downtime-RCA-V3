import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { LossAccountingVersionDto } from '../v2/loss-accounting/loss-accounting-v2.dto';
import { LossAccountingV2Service } from '../v2/loss-accounting/loss-accounting-v2.service';
import { DemandStatus } from '../valuation/entities/demand-status.entity';
import { DemandStatusesService } from '../valuation/demand-statuses.service';
import { assertPlantProduct } from './plant-products';

jest.mock('./plant-products', () => ({ assertPlantProduct: jest.fn() }));

const TENANT = 'AAAAAAAA-1111-4111-8111-111111111111';
const ORG_GRADE = 'org-grade-train-b';
const checked = new Error('product checked by assertPlantProduct');
const assertMock = assertPlantProduct as jest.MockedFunction<
  typeof assertPlantProduct
>;

const context = {
  userId: 'u1',
  tenantId: TENANT,
  organizationId: 'org-1',
  legacyRole: null,
  roles: [],
  scopes: [],
  isSuperAdmin: false,
  correlationId: 'c1',
} as RequestContext;

const manager = { query: jest.fn() } as unknown as EntityManager;

beforeEach(() => {
  assertMock.mockReset();
  assertMock.mockRejectedValue(checked);
});

/** 5.3a c5: product references outside profiles accept the plant's products and the organisation grades it enabled. */
describe('product references go through assertPlantProduct (5.3a c5)', () => {
  it("the loss-accounting policy's accounting product, on its own field", async () => {
    const service = new LossAccountingV2Service(
      { manager } as Repository<AccountingPolicy>,
      {} as AccountingPoliciesService,
    );
    const references = service as unknown as {
      assertReferences(
        of: RequestContext,
        change: LossAccountingVersionDto,
      ): Promise<void>;
    };
    const change = {
      accountingProductId: ORG_GRADE,
    } as LossAccountingVersionDto;
    await expect(references.assertReferences(context, change)).rejects.toBe(
      checked,
    );
    expect(assertMock).toHaveBeenCalledWith(
      manager,
      TENANT,
      ORG_GRADE,
      'accountingProductId',
    );
  });

  it("a demand status's product", async () => {
    const statuses = {
      manager: {
        transaction: (work: (on: EntityManager) => Promise<unknown>) =>
          work(manager),
      },
    } as unknown as Repository<DemandStatus>;
    const service = new DemandStatusesService(statuses);
    await expect(
      service.create(context, {
        productId: ORG_GRADE,
        status: 'demand_constrained',
        evidence: 'sales plan 2027-03',
        effectiveFrom: '2027-03-01T00:00:00Z',
      }),
    ).rejects.toBe(checked);
    expect(assertMock).toHaveBeenCalledWith(
      manager,
      TENANT.toLowerCase(),
      ORG_GRADE,
    );
  });
});
