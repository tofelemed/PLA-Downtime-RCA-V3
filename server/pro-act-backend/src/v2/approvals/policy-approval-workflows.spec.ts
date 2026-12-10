import { ROLES_KEY } from '../../auth/decorators/roles.decorator';
import {
  ALL_PLANT_RULE_APPROVERS,
  OEE_RCA_RULE_ROLES,
  PLANT_RULE_APPROVERS,
  WORK_REMINDER_APPROVERS,
} from '../../policies/plant-policy-roles';
import { PolicyVersionsV2Controller } from '../plant-policies/policy-versions-v2.controller';
import { APPROVAL_OUTCOMES } from './approval-outcomes';
import { WORKFLOW_APPROVALS } from './approval-workflows';
import { WORKFLOW_CHANGE_KINDS } from './changes/workflow-changes';
import { POLICY_APPROVALS } from './policy-approval-workflows';

const INBOX_KINDS = [
  'month-close-policy',
  'reconciliation-sla-policy',
  'coverage-gate-policy',
  'tolerance-policy',
  'oee-policy',
  'rca-policy',
  'work-reminder-policy',
];

describe('plant-rule approval inbox definitions (D-P6-1, F12)', () => {
  it('lists the drafts of the seven plant rules to their approvers, decided through policy-versions', () => {
    expect(POLICY_APPROVALS.map((item) => item.kind)).toEqual(INBOX_KINDS);
    for (const kind of INBOX_KINDS)
      expect(WORKFLOW_APPROVALS.some((item) => item.kind === kind)).toBe(true);
    const month = POLICY_APPROVALS[0];
    expect(month).toMatchObject({
      label: 'Month close',
      roles: PLANT_RULE_APPROVERS,
      unit: 'r.unitId',
      resource: 'policy-versions',
      actions: ['approve', 'reject'],
      state: "'proposed'",
    });
    expect(month.pending).toBe(
      "r.policyKind = 'month_close' AND r.approvedAt IS NULL AND r.rejectedAt IS NULL",
    );
    expect(month.title).toBe("concat('Month close · version ', r.version)");
    expect(POLICY_APPROVALS[4].roles).toBe(OEE_RCA_RULE_ROLES);
    expect(POLICY_APPROVALS[6]).toMatchObject({
      label: 'Work reminders',
      roles: WORK_REMINDER_APPROVERS,
      href: "CASE WHEN r.unitId IS NULL THEN '/setup/loss-accounting#plant-rule-work_reminders' ELSE replace('/setup/loss-accounting#plant-rule-work_reminders', '{unitId}', (r.unitId)::text) END",
    });
  });

  it('links each draft to its rule’s page, a unit’s own where the page takes one', () => {
    expect(POLICY_APPROVALS[0].href).toBe(
      "CASE WHEN r.unitId IS NULL THEN '/setup/loss-accounting#plant-rule-month_close' ELSE replace('/setup/loss-accounting#plant-rule-month_close', '{unitId}', (r.unitId)::text) END",
    );
    expect(POLICY_APPROVALS[4].href).toBe(
      "CASE WHEN r.unitId IS NULL THEN '/master-data/stop-policy' ELSE replace('/master-data/stop-policy?unitId={unitId}', '{unitId}', (r.unitId)::text) END",
    );
  });

  it('a decided draft keeps its record and change set; the self-decision flag is the shared policy rule (N3 revised)', () => {
    for (const kind of INBOX_KINDS) {
      expect(APPROVAL_OUTCOMES[kind]).toBe(
        APPROVAL_OUTCOMES['loss-accounting'],
      );
      expect(WORKFLOW_CHANGE_KINDS[kind]).toMatchObject({
        link: 'basedOnId',
        approvedAsOf: 'v.approvedAt IS NOT NULL AND v.approvedAt < :asOf',
      });
    }
    expect(APPROVAL_OUTCOMES['oee-policy'].selfDecided).toBe(
      'coalesce(r.approvedBy, r.rejectedBy) = r.createdBy',
    );
    expect(WORKFLOW_CHANGE_KINDS['month-close-policy'].beforeLabel).toBe(
      'Approved month close',
    );
    expect(WORKFLOW_CHANGE_KINDS['oee-policy'].beforeLabel).toBe(
      'Approved OEE rules',
    );
  });

  it('the decision routes accept every plant-rule approver role; the service checks the kind’s own', () => {
    for (const handler of ['approve', 'reject'] as const) {
      const method: unknown = Object.getOwnPropertyDescriptor(
        PolicyVersionsV2Controller.prototype,
        handler,
      )?.value;
      expect(Reflect.getMetadata(ROLES_KEY, method as object)).toEqual([
        ...ALL_PLANT_RULE_APPROVERS,
      ]);
    }
  });
});
