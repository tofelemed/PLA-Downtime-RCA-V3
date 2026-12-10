import {
  isPlantPolicyKind,
  PLANT_POLICY_KINDS,
  plantPolicy,
} from './plant-policy-kinds';
import {
  ALL_PLANT_RULE_APPROVERS,
  OEE_RCA_RULE_ROLES,
  PLANT_RULE_APPROVERS,
  WORK_REMINDER_APPROVERS,
  WORK_REMINDER_WRITERS,
} from './plant-policy-roles';

describe('plant-rule registry (D-P6-1)', () => {
  it('lists the seven plant-rule kinds with their scope; loss accounting and source authority stay with their own services', () => {
    expect(PLANT_POLICY_KINDS).toEqual([
      'month_close',
      'reconciliation_sla',
      'coverage_gate',
      'reconciliation_tolerance',
      'oee_policy',
      'rca_policy',
      'work_reminders',
    ]);
    expect(plantPolicy('month_close').scope).toBe('plant');
    expect(plantPolicy('coverage_gate').scope).toBe('plant_or_unit');
    expect([
      isPlantPolicyKind('loss_accounting'),
      isPlantPolicyKind('source_authority'),
      isPlantPolicyKind('valuation_basis'),
    ]).toEqual([false, false, false]);
  });

  it('templates parse with their own parser (no template is invalid)', () => {
    for (const kind of PLANT_POLICY_KINDS)
      expect(() =>
        plantPolicy(kind).parse(plantPolicy(kind).template()),
      ).not.toThrow();
  });

  it('a template is a fresh copy: changing one never changes the next draft’s start', () => {
    const first = plantPolicy('reconciliation_sla').template();
    first.escalations.push({ afterHours: 96, role: 'x' });
    expect(
      plantPolicy('reconciliation_sla').template().escalations,
    ).toHaveLength(2);
  });

  it('names, scopes, roles and pages of every kind', () => {
    expect(
      PLANT_POLICY_KINDS.map((kind) => {
        const rule = plantPolicy(kind);
        return [rule.kind, rule.label, rule.scope];
      }),
    ).toEqual([
      ['month_close', 'Month close', 'plant'],
      ['reconciliation_sla', 'Reconciliation deadlines', 'plant'],
      ['coverage_gate', 'Coverage gate', 'plant_or_unit'],
      [
        'reconciliation_tolerance',
        'Tolerance and coding gates',
        'plant_or_unit',
      ],
      ['oee_policy', 'OEE rules', 'plant_or_unit'],
      ['rca_policy', 'RCA triggers', 'plant_or_unit'],
      ['work_reminders', 'Work reminders', 'plant'],
    ]);
    expect(plantPolicy('coverage_gate').approvers).toBe(PLANT_RULE_APPROVERS);
    expect(plantPolicy('oee_policy').writers).toBe(OEE_RCA_RULE_ROLES);
    expect(plantPolicy('rca_policy').approvers).toBe(OEE_RCA_RULE_ROLES);
    expect([...ALL_PLANT_RULE_APPROVERS].sort()).toEqual([
      'manager_approver',
      'production_accountant',
    ]);
    expect(plantPolicy('month_close').href(null)).toBe(
      '/setup/loss-accounting#plant-rule-month_close',
    );
    expect(plantPolicy('oee_policy').href(null)).toBe(
      '/master-data/stop-policy',
    );
    expect(plantPolicy('oee_policy').href('u1')).toBe(
      '/master-data/stop-policy?unitId=u1',
    );
    expect(plantPolicy('rca_policy').href('u1')).toBe('/events/rca-triggers');
  });

  it('work reminders: the plant administrator or plant management drafts, plant management approves (D-P6-1)', () => {
    const rule = plantPolicy('work_reminders');
    expect(rule.writers).toBe(WORK_REMINDER_WRITERS);
    expect([...rule.writers]).toEqual(['TenantAdmin', 'manager_approver']);
    expect(rule.approvers).toBe(WORK_REMINDER_APPROVERS);
    expect([...rule.approvers]).toEqual(['manager_approver']);
    expect(rule.href(null)).toBe(
      '/setup/loss-accounting#plant-rule-work_reminders',
    );
    expect(rule.template()).toEqual({
      dueLeadDays: 2,
      overdueEscalateDays: 7,
      uncodedAgeHours: 4,
      uncodedEscalateHours: 24,
      longStopHours: 2,
      longStopEscalateHours: 8,
    });
  });
});
