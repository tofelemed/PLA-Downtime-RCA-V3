import { describe, expect, it } from 'vitest';
import type { RcaPolicyRules } from './rca-policy-api';
import { rulesDraftOf, rulesErrors, rulesInputOf } from './rca-policy-rules-draft';

const RULES: RcaPolicyRules = {
  effectiveness: { baselineLookbackDays: 90, minExposureHours: 720, requiredReduction: 0.5, reviewDays: 90, zeroRepeatClasses: ['major'], minimumCoverage: 0.95 },
  fmea: { method: 'rpn', rpnThreshold: 100, severityReview: 9, priorityRules: [{ priority: 'high', severityMin: 9, occurrenceMin: 4, detectionMin: 1 }] },
  fiveWhy: { guidelineLevels: 5, minLevels: 1, evidencePerLevel: true, unsupportedRootCauses: ['operator error', 'human error'] },
  investigation: {
    minor: { methodGroups: [['five_why', 'fishbone']], minTeamMembers: 0 },
    significant: { methodGroups: [['timeline'], ['fishbone', 'logic_tree']], minTeamMembers: 2 },
    major: { methodGroups: [['timeline'], ['barrier', 'fmea']], minTeamMembers: 3 },
  },
  rootCauseEvidence: { blockFrom: 'major' },
};

describe('RCA policy workflow rules form (effectiveness, FMEA, 5-Why, methods)', () => {
  it('round-trips the version in force and keeps the FMEA priority table', () => {
    expect(rulesInputOf(rulesDraftOf(RULES), RULES)).toEqual(RULES);
  });

  it('sends edited values; an out-of-range value blocks saving (the server validates again)', () => {
    const draft = { ...rulesDraftOf(RULES), minExposureHours: '600', requiredReductionPercent: '40', methodGroups: { ...rulesDraftOf(RULES).methodGroups, minor: [['five_why'], ['fishbone', 'change']] } };
    const input = rulesInputOf(draft, RULES);
    expect(input?.effectiveness).toMatchObject({ minExposureHours: 600, requiredReduction: 0.4 });
    expect(input?.investigation.minor.methodGroups).toEqual([['five_why'], ['fishbone', 'change']]);
    expect(rulesInputOf({ ...draft, severityReview: '11' }, RULES)).toBeNull();
    expect(rulesInputOf({ ...draft, minExposureHours: '' }, RULES)).toBeNull();
  });

  it('edits the minimum state-data coverage as a percent (0–100); a version without it shows the 95 % default', () => {
    const draft = rulesDraftOf(RULES);
    expect(draft.minimumCoveragePercent).toBe('95');
    expect(rulesInputOf({ ...draft, minimumCoveragePercent: '97.5' }, RULES)?.effectiveness.minimumCoverage).toBe(0.975);
    expect(rulesInputOf({ ...draft, minimumCoveragePercent: '0' }, RULES)?.effectiveness.minimumCoverage).toBe(0);
    expect(rulesInputOf({ ...draft, minimumCoveragePercent: '101' }, RULES)).toBeNull();
    expect(rulesInputOf({ ...draft, minimumCoveragePercent: '' }, RULES)).toBeNull();
    const older = { ...RULES.effectiveness, minimumCoverage: undefined };
    expect(rulesDraftOf({ ...RULES, effectiveness: older }).minimumCoveragePercent).toBe('95');
  });

  it('D-T4: shows and saves the optional critical tier and critical in zero-repeat classes; older versions stay valid', () => {
    const older = rulesDraftOf(RULES);
    expect(older.methodGroups.critical).toEqual([]);
    expect(older.minTeamMembers.critical).toBe('');
    expect(rulesInputOf(older, RULES)?.investigation).not.toHaveProperty('critical');
    const withCritical: RcaPolicyRules = {
      ...RULES,
      effectiveness: { ...RULES.effectiveness, zeroRepeatClasses: ['major', 'critical'] },
      investigation: { ...RULES.investigation, critical: { methodGroups: [['timeline'], ['fault_tree', 'barrier']], minTeamMembers: 4 } },
    };
    expect(rulesDraftOf(withCritical).zeroRepeatClasses).toEqual(['major', 'critical']);
    expect(rulesInputOf(rulesDraftOf(withCritical), withCritical)).toEqual(withCritical);
    const edited = { ...older, zeroRepeatClasses: [...older.zeroRepeatClasses, 'critical' as const], methodGroups: { ...older.methodGroups, critical: [['timeline']] }, minTeamMembers: { ...older.minTeamMembers, critical: '5' } };
    const input = rulesInputOf(edited, RULES);
    expect(input?.investigation.critical).toEqual({ methodGroups: [['timeline']], minTeamMembers: 5 });
    expect(input?.effectiveness.zeroRepeatClasses).toEqual(['major', 'critical']);
    expect(rulesInputOf({ ...edited, minTeamMembers: { ...edited.minTeamMembers, critical: '' } }, RULES)).toBeNull();
  });

  it('P03 D12: reads the root-cause evidence class from the version in force (missing → Significant) and sends it as the DTO expects', () => {
    expect(rulesDraftOf(RULES).rootCauseEvidenceFrom).toBe('major');
    const older: RcaPolicyRules = { ...RULES, rootCauseEvidence: undefined };
    expect(rulesDraftOf(older).rootCauseEvidenceFrom).toBe('significant');
    expect(rulesInputOf(rulesDraftOf(older), older)?.rootCauseEvidence).toEqual({ blockFrom: 'significant' });
    const adviceOnly: RcaPolicyRules = { ...RULES, rootCauseEvidence: { blockFrom: null } };
    expect(rulesDraftOf(adviceOnly).rootCauseEvidenceFrom).toBe('never');
    expect(rulesInputOf(rulesDraftOf(adviceOnly), adviceOnly)?.rootCauseEvidence).toEqual({ blockFrom: null });
    expect(rulesInputOf({ ...rulesDraftOf(RULES), rootCauseEvidenceFrom: 'never' }, RULES)?.rootCauseEvidence).toEqual({ blockFrom: null });
    expect(rulesInputOf({ ...rulesDraftOf(adviceOnly), rootCauseEvidenceFrom: 'minor' }, adviceOnly)?.rootCauseEvidence).toEqual({ blockFrom: 'minor' });
  });

  it('Ask 4: method groups are arrays of method keys; an empty group is never sent', () => {
    const draft = rulesDraftOf(RULES);
    expect(draft.methodGroups.significant).toEqual([['timeline'], ['fishbone', 'logic_tree']]);
    const withEmpty = { ...draft, methodGroups: { ...draft.methodGroups, significant: [['timeline'], [], ['fishbone', 'logic_tree']] } };
    expect(rulesInputOf(withEmpty, RULES)?.investigation.significant.methodGroups).toEqual([['timeline'], ['fishbone', 'logic_tree']]);
  });

  it('ruling 13: a message per whole-number field, the percent words kept', () => {
    const draft = rulesDraftOf(RULES);
    expect(rulesErrors(draft)).toEqual({});
    expect(rulesErrors({ ...draft, minExposureHours: '0', reviewDays: 'x' })).toEqual({ minExposureHours: 'Enter a whole number of 1 or more', reviewDays: 'Enter a whole number of 1 or more' });
    expect(rulesErrors({ ...draft, severityReview: '11' })).toEqual({ severityReview: 'Enter a whole number from 1 to 10' });
    expect(rulesErrors({ ...draft, requiredReductionPercent: '0', minimumCoveragePercent: '101' })).toEqual({
      requiredReductionPercent: 'Enter a percentage above 0, up to 100.',
      minimumCoveragePercent: 'Enter a percentage from 0 to 100.',
    });
    expect(rulesErrors({ ...draft, minTeamMembers: { ...draft.minTeamMembers, significant: '-1' } })).toEqual({ 'team-significant': 'Enter a whole number, 0 or more' });
    expect(rulesErrors({ ...draft, minTeamMembers: { ...draft.minTeamMembers, critical: '' } })).toEqual({});
    const criticalSet = { ...draft, methodGroups: { ...draft.methodGroups, critical: [['timeline']] } };
    expect(rulesErrors(criticalSet)).toEqual({ 'team-critical': 'Enter a whole number, 0 or more' });
    expect(rulesInputOf(criticalSet, RULES)).toBeNull();
  });
});
