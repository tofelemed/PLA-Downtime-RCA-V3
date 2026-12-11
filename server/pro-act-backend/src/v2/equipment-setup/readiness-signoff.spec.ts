import {
  AccountingPolicy,
  PolicyKind,
} from '../../periods/entities/accounting-policy.entity';
import { SIGNOFF_KINDS, signoffCheck } from './readiness-signoff';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';

const QUERY = {
  unitId: '11111111-1111-4111-8111-111111111111',
  from: '2026-11-01T00:00:00Z',
  to: '2026-11-08T00:00:00Z',
} as EquipmentReadinessQueryDto;

const row = (
  kind: PolicyKind,
  over: Partial<AccountingPolicy> = {},
): AccountingPolicy =>
  ({
    id: `${kind}-1`,
    policyKind: kind,
    unitId: null,
    version: 1,
    body: {},
    effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    effectiveTo: null,
    approvedAt: new Date('2026-01-01T00:00:00Z'),
    approvedBy: 'person-1',
    rejectedAt: null,
    ...over,
  }) as AccountingPolicy;

describe('readiness policy_signoff (owner N4)', () => {
  it('missing, naming each plant rule without an approved version covering the window; a draft does not count', () => {
    const rows = SIGNOFF_KINDS.filter(
      (k) => k !== 'oee_policy' && k !== 'reconciliation_tolerance',
    ).map((k) => row(k));
    rows.push(row('oee_policy', { approvedAt: null, approvedBy: null }));
    const result = signoffCheck(rows, QUERY, 'Asia/Tehran');
    expect(result).toMatchObject({
      id: 'policy_signoff',
      stepId: 'cadence',
      label: 'Plant rules signed off',
      status: 'missing',
    });
    expect(result.detail).toContain(
      'Not configured: Tolerance and coding gates, OEE rules',
    );
  });

  it('a version that starts inside the window does not cover it', () => {
    const rows = SIGNOFF_KINDS.map((k) => row(k));
    rows[0] = row(SIGNOFF_KINDS[0], {
      effectiveFrom: new Date('2026-11-03T00:00:00Z'),
    });
    const result = signoffCheck(rows, QUERY, 'Asia/Tehran');
    expect(result.status).toBe('missing');
    // approved, so never "Not configured" or "Sign off a version"
    expect(result.detail).toBe(
      'Approved, but not in force for the whole window: Month close (applies from 3 Nov 2026, 03:30).',
    );
  });

  it('needs attention when a version in force was approved by no person (a system row)', () => {
    const rows = SIGNOFF_KINDS.map((k) =>
      k === 'reconciliation_tolerance' ? row(k, { approvedBy: null }) : row(k),
    );
    const result = signoffCheck(rows, QUERY, 'Asia/Tehran');
    expect(result.status).toBe('needs_attention');
    expect(result.detail).toContain(
      'No person signed off: Tolerance and coding gates',
    );
  });

  it('ready when every plant rule has a signed-off version covering the window', () => {
    expect(
      signoffCheck(
        SIGNOFF_KINDS.map((k) => row(k)),
        QUERY,
        'Asia/Tehran',
      ).status,
    ).toBe('ready');
  });
});
