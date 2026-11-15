import { predecessorJoin } from './family-changes';
import { VERSION_CHANGE_KINDS } from './version-changes';
import { WORKFLOW_CHANGE_KINDS } from './workflow-changes';

const KINDS = { ...VERSION_CHANGE_KINDS, ...WORKFLOW_CHANGE_KINDS };
const DECIDED_AT = '2026-11-13T07:12:00.123456Z';

/**
 * UI review 42.5 (fix round 8): What changes of a decided version read against the predecessor approved today. A
 * predecessor retired since (or, for a plan, superseded) was gone, so the version read "New record", and a version
 * approved later could stand in as its "predecessor". A decided record reads against the predecessor in force when it
 * was decided.
 */
describe('decision-time predecessor (UI review 42.5)', () => {
  it('a pending record still reads against the version approved now', () => {
    const join = predecessorJoin(KINDS.rate, null);
    expect(join.condition).toContain("v.state = 'approved'");
    expect(join.condition).not.toContain(':asOf');
    expect(join.parameters).toEqual({});
  });

  it('a decided record reads against the version in force when it was decided', () => {
    const join = predecessorJoin(KINDS.rate, DECIDED_AT);
    expect(join.condition).toContain(KINDS.rate.approvedAsOf);
    expect(join.condition).not.toContain("v.state = 'approved'");
    expect(join.parameters).toEqual({ asOf: DECIDED_AT });
  });

  it('every kind with a version family says which versions were in force at a decision', () => {
    const missing = Object.entries(KINDS)
      .filter(([, kind]) => kind.family.length > 0)
      .filter(([, kind]) => !kind.approvedAsOf?.includes(':asOf'))
      .map(([name]) => name);
    expect(missing).toEqual([]);
  });

  it('versioned master data: approved before the decision and not retired by then', () => {
    const rule = KINDS.profile.approvedAsOf ?? '';
    expect(rule).toContain('v.approvedAt < :asOf');
    expect(rule).toContain(
      "NOT (v.state = 'retired' AND v.updatedAt <= :asOf)",
    );
  });

  it('plan: approved before the decision and not yet superseded by a later approval', () => {
    const rule = KINDS.plan.approvedAsOf ?? '';
    expect(rule).toContain('v.approvedAt < :asOf');
    expect(rule).toContain('n.supersedes_version_id = v.id');
    expect(rule).toContain('n.approved_at < :asOf');
  });

  it('policies, budgets and status rules: approved (decided) before the decision', () => {
    for (const name of [
      'valuation-policy',
      'source-authority',
      'loss-accounting',
      'source-status',
    ])
      expect([name, KINDS[name].approvedAsOf]).toEqual([
        name,
        'v.approvedAt IS NOT NULL AND v.approvedAt < :asOf',
      ]);
    expect(KINDS['uncertainty-budget'].approvedAsOf).toBe(
      "v.state = 'approved' AND v.decidedAt < :asOf",
    );
  });
});
