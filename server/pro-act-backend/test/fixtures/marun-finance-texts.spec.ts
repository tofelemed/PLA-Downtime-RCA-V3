import {
  COURSE_WORDING,
  demandCorrections,
  policyCorrections,
} from '../../scripts/marun-train/finance-text-plan';
import {
  DEMAND,
  VALUATION_POLICY,
} from '../../scripts/marun-train/train-catalog-setup';
import { PLAN } from '../../scripts/marun-train/train-catalog';

/** QA re-test N3: no course wording in HDPE-TRAIN's finance texts; the live rewrite is idempotent. */
describe('marun-train finance texts', () => {
  it('the seeder catalogue texts carry no course wording', () => {
    const texts = [
      DEMAND.evidence,
      VALUATION_POLICY.notes,
      VALUATION_POLICY.backdateReason,
      PLAN.changeReason,
    ];
    for (const text of texts) expect(text).not.toMatch(COURSE_WORDING);
  });

  it('plans one correction per stale record and none for plain ones (second run changes nothing)', () => {
    expect(
      demandCorrections([
        {
          id: 'd1',
          evidence: 'Training assumption (guide lesson 21): unmet orders',
        },
      ])[0].body,
    ).toEqual({ evidence: DEMAND.evidence });
    expect(
      demandCorrections([{ id: 'd1', evidence: DEMAND.evidence }]),
    ).toEqual([]);
    const policies = policyCorrections([
      {
        id: 'p1',
        notes: 'Guide lesson 21 notes',
        backdateReason:
          'Commissioning: the training plant is valued from October 2026 (guide lesson 21)',
      },
      { id: 'p2', notes: null, backdateReason: null },
    ]);
    expect(policies).toEqual([
      {
        label: 'valuation policy p1 text',
        path: '/v2/valuation-policies/p1/text',
        body: {
          notes: VALUATION_POLICY.notes,
          backdateReason: VALUATION_POLICY.backdateReason,
        },
      },
    ]);
  });
});
