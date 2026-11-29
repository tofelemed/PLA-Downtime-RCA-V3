import { policyStandings } from '../../domain/valuation/policy-standing';
import { VALUATION_POLICY_V4_BODY } from '../../domain/valuation/valuation-policy';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { toValuationPolicyView } from './valuation-v2.view';

/** Test data only: a plant's two approved tenant-wide versions as stored, both windows open (no `effectiveTo`). */
function version(
  id: string,
  number: number,
  effectiveFrom: string,
): AccountingPolicy {
  return Object.assign(new AccountingPolicy(), {
    id,
    tenantId: 'tenant-a',
    policyKind: 'valuation_basis',
    unitId: null,
    scopeKey: 'tenant',
    version: number,
    body: { ...VALUATION_POLICY_V4_BODY },
    effectiveFrom: new Date(effectiveFrom),
    effectiveTo: null,
    approvedBy: 'user-kamran',
    approvedAt: new Date('2026-10-18T12:10:00Z'),
    notes: null,
    backdateReason: null,
    restateApproved: false,
    createdBy: 'user-darya',
    createdAt: new Date('2026-10-18T12:00:00Z'),
  });
}

describe('valuation policy view (UI review 55.1, owner D28)', () => {
  it('two approved versions: only the newer one is in force, and the older one is valid until the newer one starts', () => {
    const v1 = version('v1', 1, '1970-01-01T00:00:00Z');
    const v2 = version('v2', 2, '2026-10-17T02:30:00Z');
    const standings = policyStandings(
      [v1, v2].map((p) => ({
        id: p.id,
        version: p.version,
        unitId: p.unitId,
        approved: p.approvedAt !== null,
        effectiveFrom: p.effectiveFrom,
        effectiveTo: p.effectiveTo,
      })),
      new Date('2026-11-15T08:00:00Z'),
    );
    const [older, newer] = [v1, v2].map((p) => {
      const standing = standings.get(p.id);
      if (!standing) throw new Error(`no standing for ${p.id}`);
      return toValuationPolicyView(p, standing);
    });
    expect(newer).toMatchObject({
      version: 2,
      inForce: true,
      validUntil: null,
      effectiveTo: null,
    });
    expect(older).toMatchObject({
      version: 1,
      inForce: false,
      validUntil: '2026-10-17T02:30:00.000Z',
      // the stored window is shown as stored: nothing is rewritten
      effectiveTo: null,
    });
  });
});
