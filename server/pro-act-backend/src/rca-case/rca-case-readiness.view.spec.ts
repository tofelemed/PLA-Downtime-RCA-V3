import { RCA_POLICY_DEFAULT } from '../domain/rca/rca-policy';
import { rulesOf } from './rca-case-readiness.view';

describe('rulesOf (readiness rules, P03)', () => {
  it('sends the policy method groups of the class and the D12 class', () => {
    const rules = rulesOf(RCA_POLICY_DEFAULT, 'significant', 'significant');
    expect(rules.methodGroups).toEqual(
      RCA_POLICY_DEFAULT.investigation.significant.methodGroups,
    );
    expect(rules.rootCauseEvidenceBlockFrom).toBe('significant');
    expect(rules.investigationDepth?.methodGroups).toEqual([
      ['five_why', 'fishbone', 'logic_tree', 'fault_tree'],
    ]);
  });

  it('an unclassified case has no method groups and no depth', () => {
    const rules = rulesOf(RCA_POLICY_DEFAULT, null, null);
    expect(rules.methodGroups).toBeNull();
    expect(rules.investigationDepth).toBeNull();
    expect(rules.consequenceClass).toBeNull();
  });
});
