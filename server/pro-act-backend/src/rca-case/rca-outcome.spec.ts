import { EntityManager } from 'typeorm';
import { RcaAction } from '../rca/entities/rca-action.entity';
import { ApprovedImpact } from './approved-impact';
import { caseOutcome } from './rca-outcome';

jest.mock('./approved-snapshot-view', () => ({
  approvedImpactAsApproved: jest.fn(() =>
    Promise.resolve({ lines: 0 } as unknown as ApprovedImpact),
  ),
}));

const claim = (
  claimedAvoidedLoss: string | null,
  claimedCurrency: string | null,
): RcaAction =>
  ({
    id: `a-${claimedAvoidedLoss ?? 'none'}-${claimedCurrency ?? 'none'}`,
    title: 'Replace Extruder1 gearbox bearing',
    claimedAvoidedLoss,
    claimedCurrency,
    postAction: null,
  }) as unknown as RcaAction;

/** A case with no links (the approved impact is stubbed) whose actions are `actions`. */
function managerWith(actions: RcaAction[]): EntityManager {
  return {
    query: jest.fn(() => Promise.resolve([])),
    getRepository: () => ({ find: () => Promise.resolve(actions) }),
  } as unknown as EntityManager;
}

describe('case outcome claims, USD only (owner decision 9)', () => {
  it('sums the USD claims; a claim stored in IRR (history) is skipped, not listed, never converted', async () => {
    const outcome = await caseOutcome(
      managerWith([
        claim('25000', 'USD'),
        claim('15000000000', 'IRR'),
        claim('500.5', 'USD'),
        claim(null, null),
      ]),
      { tenantId: 't1', rcaId: 'c1' },
    );
    expect(outcome.claimedAvoided).toEqual([
      { currency: 'USD', amount: '25500.5', actions: 2 },
    ]);
  });

  it('a case whose only claim is in IRR lists no claim', async () => {
    const outcome = await caseOutcome(
      managerWith([claim('15000000000', 'IRR')]),
      { tenantId: 't1', rcaId: 'c1' },
    );
    expect(outcome.claimedAvoided).toEqual([]);
  });
});
