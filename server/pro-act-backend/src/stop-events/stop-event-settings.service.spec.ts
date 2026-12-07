import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import { OEE_POLICY_DEFAULT } from '../periods/engine-policy-bodies';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { isPolicyNotApproved } from '../policies/policy-errors';
import { StopEventSettingsService } from './stop-event-settings.service';

const SCOPE = { tenantId: 'tenant-1', unitId: 'unit-1' };
const AT = new Date('2026-12-01T08:00:00Z');
const MANAGER = {} as EntityManager;

function serviceWith(found: Partial<AccountingPolicy> | null) {
  const findInForce = jest.fn().mockResolvedValue(found);
  const resolveEngine = jest.fn();
  const policies = {
    findInForce,
    resolveEngine,
  } as unknown as AccountingPoliciesService;
  return {
    service: new StopEventSettingsService(policies),
    findInForce,
    resolveEngine,
  };
}

describe('StopEventSettingsService', () => {
  it('reads the oee_policy in force only, never the engine trio (tolerance / loss accounting)', async () => {
    const { service, findInForce, resolveEngine } = serviceWith({
      id: 'oee-v2',
      body: {
        ...OEE_POLICY_DEFAULT,
        stopEvents: { deriveFromState: true },
      },
    });

    const result = await service.resolve(MANAGER, SCOPE, AT);

    expect(findInForce).toHaveBeenCalledWith(MANAGER, SCOPE, 'oee_policy', AT);
    expect(resolveEngine).not.toHaveBeenCalled();
    expect(result.policyVersionId).toBe('oee-v2');
    expect(result.settings.deriveFromState).toBe(true);
  });

  it('answers 422 POLICY_NOT_APPROVED naming oee_policy and the unit when none is approved', async () => {
    const { service } = serviceWith(null);

    const error: unknown = await service
      .resolve(MANAGER, SCOPE, AT)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(isPolicyNotApproved(error)).toBe(true);
    const response = (error as UnprocessableEntityException).getResponse();
    expect(response).toMatchObject({
      details: { kind: 'oee_policy', unitId: 'unit-1' },
    });
  });
});
