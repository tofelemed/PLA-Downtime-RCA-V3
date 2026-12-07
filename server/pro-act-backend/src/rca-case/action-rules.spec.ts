import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { RcaAction } from '../rca/entities/rca-action.entity';
import { assertActionConsistent } from './action-rules';
import { RcaScope } from './rca-scope';

const SCOPE: RcaScope = { tenantId: 't1', units: null, userId: 'u-omid' };
/** No owner or verifier is named, so no membership is read. */
const MANAGER = {} as EntityManager;

const check = (action: Partial<RcaAction>) =>
  assertActionConsistent(MANAGER, SCOPE, action);

describe('a claimed avoided loss needs its currency, USD (owner decision 9)', () => {
  it('a 25,000 claim in USD is consistent; no claim needs no currency', async () => {
    await expect(
      check({ claimedAvoidedLoss: '25000', claimedCurrency: 'USD' }),
    ).resolves.toBeUndefined();
    await expect(
      check({ claimedAvoidedLoss: null, claimedCurrency: null }),
    ).resolves.toBeUndefined();
  });

  it('a new amount on an action still storing IRR (a PATCH of the amount only) is refused on claimedCurrency', async () => {
    const refusal = check({
      claimedAvoidedLoss: '30000',
      claimedCurrency: 'IRR',
    });
    await expect(refusal).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(refusal).rejects.toMatchObject({
      response: {
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          {
            field: 'claimedCurrency',
            message: 'a claimed avoided loss needs its currency (USD)',
          },
        ],
      },
    });
  });

  it('an amount without currency is refused as before', async () => {
    await expect(
      check({ claimedAvoidedLoss: '30000', claimedCurrency: null }),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION_FAILED' } });
  });
});
