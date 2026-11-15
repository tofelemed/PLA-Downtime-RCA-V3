import { EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../common/context/request-context';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { RECONCILIATION_TOLERANCE_DEFAULT } from '../periods/engine-policy-bodies';
import { ProfileReferences } from '../profiles/profile-references';
import { UncertaintyBudget } from './entities/uncertainty-budget.entity';
import { ToleranceInForceService } from './tolerance-in-force.service';

const TENANT = '00000000-0000-4000-8000-000000000001';
const UNIT = '00000000-0000-4000-8000-000000000002';
const BUDGET = '00000000-0000-4000-8000-000000000003';
const NOW = new Date('2026-11-13T08:00:00Z');

const context: RequestContext = {
  ...anonymousContext('tolerance-spec'),
  userId: '00000000-0000-4000-8000-000000000009',
  tenantId: TENANT,
};

function policyRow(body: object, unitId: string | null): AccountingPolicy {
  return {
    id: 'policy-3',
    version: 3,
    unitId,
    body,
    effectiveFrom: new Date('2026-10-14T06:00:00Z'),
  } as unknown as AccountingPolicy;
}

function serviceWith(
  row: AccountingPolicy | null,
  budget: Partial<UncertaintyBudget> | null = null,
  unitOfMeasure: string | null = 't',
) {
  const assertUnit = jest.fn(() => Promise.resolve());
  const toleranceInForce = jest.fn(() => Promise.resolve(row));
  const query = jest.fn(() =>
    Promise.resolve([{ unit_of_measure: unitOfMeasure }]),
  );
  const manager = {
    findOneBy: jest.fn(() => Promise.resolve(budget)),
    query,
  } as unknown as EntityManager;
  const service = new ToleranceInForceService(
    manager,
    { assertUnit } as unknown as ProfileReferences,
    { toleranceInForce } as unknown as AccountingPoliciesService,
    { now: () => NOW },
  );
  return { service, assertUnit, toleranceInForce, query };
}

/** Page 38 Ask 2 (owner D21): the unit's tolerance in force and the budget it was adopted from, read without a write. */
describe('the unit’s tolerance in force (SME E4, page 38)', () => {
  it('checks the unit is in the caller’s scope and reads the version in force now', async () => {
    const { service, assertUnit, toleranceInForce } = serviceWith(null);
    await service.read(context, UNIT);
    expect(assertUnit).toHaveBeenCalledWith(context, UNIT);
    expect(toleranceInForce).toHaveBeenCalledWith(
      expect.anything(),
      { tenantId: TENANT, unitId: UNIT },
      NOW,
    );
  });

  it('no version yet: the zero default, said as such (no version, no budget)', async () => {
    const { service } = serviceWith(null);
    expect(await service.read(context, UNIT)).toEqual({
      unitId: UNIT,
      policyId: null,
      version: null,
      scope: null,
      mode: 'zero',
      value: 0,
      effectiveFrom: null,
      uncertaintyBudgetId: null,
      justification: null,
      uom: 't',
      asOf: NOW.toISOString(),
    });
  });

  it('a plant-wide percent tolerance: its version, no budget', async () => {
    const { service } = serviceWith(
      policyRow(
        { ...RECONCILIATION_TOLERANCE_DEFAULT, mode: 'percent', value: 5 },
        null,
      ),
    );
    expect(await service.read(context, UNIT)).toMatchObject({
      policyId: 'policy-3',
      version: 3,
      scope: 'plant',
      mode: 'percent',
      value: 5,
      effectiveFrom: '2026-10-14T06:00:00.000Z',
      uncertaintyBudgetId: null,
      justification: null,
    });
  });

  it('an adopted absolute tolerance: the unit’s version and the budget it came from', async () => {
    const body = {
      ...RECONCILIATION_TOLERANCE_DEFAULT,
      mode: 'absolute',
      value: 1,
      uncertaintyBudgetId: BUDGET,
    };
    const budget: Partial<UncertaintyBudget> = {
      id: BUDGET,
      unitId: UNIT,
      boundary: 'pellet_outlet',
      uom: 't',
      combinedStandardUncertainty: '0.5',
      coverageFactor: '2',
      expandedUncertainty: '1',
      calibrationRef: 'CAL-1',
      reviewDueAt: new Date('2027-02-10T02:30:00Z'),
    };
    const { service } = serviceWith(policyRow(body, UNIT), budget);
    expect(await service.read(context, UNIT)).toMatchObject({
      scope: 'unit',
      mode: 'absolute',
      value: 1,
      uncertaintyBudgetId: BUDGET,
      justification: {
        budgetId: BUDGET,
        found: true,
        boundary: 'pellet_outlet',
        uom: 't',
        reviewOverdue: false,
        valueMatchesExpandedUncertainty: true,
      },
    });
  });

  it('UI review 38.6: an absolute tolerance that names no budget carries the unit’s unit of measure', async () => {
    const body = {
      ...RECONCILIATION_TOLERANCE_DEFAULT,
      mode: 'absolute',
      value: 2,
    };
    const { service, query } = serviceWith(policyRow(body, UNIT));
    expect(await service.read(context, UNIT)).toMatchObject({
      mode: 'absolute',
      value: 2,
      uncertaintyBudgetId: null,
      justification: null,
      uom: 't',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('"unit_of_measure"'),
      [UNIT, TENANT],
    );
  });

  it('UI review 38.6: a unit that names no unit of measure reads null, never a guessed unit', async () => {
    const { service } = serviceWith(null, null, null);
    expect((await service.read(context, UNIT)).uom).toBeNull();
    const blank = serviceWith(null, null, '  ');
    expect((await blank.service.read(context, UNIT)).uom).toBeNull();
  });
});
