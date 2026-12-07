import { describe, expect, it } from 'vitest';
import { initialPolicyForm, policyCreateBody, policyFormErrors, policyRejectBody, type PolicyForm } from './policy-form';

/** `monthCloseDefault()` as stored before Task 1.6, with its legacy keys. */
const MONTH_CLOSE = {
  quantitiesCloseWorkingDay: 3,
  financeSignOffWorkingDay: 5,
  blockOnOpenProposals: true,
  requireCertifiedDays: true,
  materiality: { enabled: false, thresholds: {}, reviewerRoles: ['production_accountant'] },
  weekendDays: [4, 5],
  financialCalendar: 'persian',
};
/** `RECONCILIATION_TOLERANCE_DEFAULT` as stored with an uncertainty budget and the reversible kinds. */
const TOLERANCE = {
  mode: 'absolute',
  value: 2.4,
  epsilon: 0.000001,
  allowUnaccountedClassification: false,
  unaccountedTargetOfShortfall: 0.02,
  uncertaintyBudgetId: '00000000-0000-4000-8000-000000000001',
  reversibleKinds: ['availability'],
};

const edit = (form: PolicyForm, fields: Record<string, string | boolean>): PolicyForm => ({ ...form, fields: { ...form.fields, ...fields } });

describe('policy form ↔ body', () => {
  it('month close: the HDPE draft (quantities close 4) sends the editable keys only, never weekendDays', () => {
    const form = edit(initialPolicyForm('month_close', MONTH_CLOSE), { quantitiesCloseWorkingDay: '4' });
    expect(policyCreateBody('month_close', form)).toEqual({
      quantitiesCloseWorkingDay: 4,
      financeSignOffWorkingDay: 5,
      blockOnOpenProposals: true,
      requireCertifiedDays: true,
      materiality: { enabled: false, thresholds: {}, reviewerRoles: ['production_accountant'] },
    });
  });

  it('adds the unit and a trimmed note only when given', () => {
    const form = { ...initialPolicyForm('coverage_gate', { requiredCoverageRatio: 0.98, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: false }, 'unit-1'), notes: '  HDPE gate  ' };
    expect(policyCreateBody('coverage_gate', form)).toEqual({ requiredCoverageRatio: 0.98, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: false, unitId: 'unit-1', notes: 'HDPE gate' });
  });

  it('tolerance: 0.5 is sent as 0.5 (per cent points); epsilon is carried over; budgets and reversible kinds are not sent', () => {
    const form = edit(initialPolicyForm('reconciliation_tolerance', TOLERANCE), { mode: 'percent', value: '0.5', submitGateMode: 'block' });
    expect(policyCreateBody('reconciliation_tolerance', form)).toEqual({
      mode: 'percent',
      value: 0.5,
      epsilon: 0.000001,
      allowUnaccountedClassification: false,
      unaccountedTargetOfShortfall: 0.02,
      submitGate: { mode: 'block', codedRatioTarget: 0.95 },
      dayGate: { mode: 'warn', codedRatioTarget: 0.99 },
      bridgeLimits: { absolute: null, relative: null, overLimit: 'second_review' },
    });
  });

  it('tolerance: blank optional limits are null, percents become shares', () => {
    const form = edit(initialPolicyForm('reconciliation_tolerance', TOLERANCE), { unaccountedTargetPercent: '', bridgeAbsolute: '3', bridgeRelativePercent: '1' });
    expect(policyCreateBody('reconciliation_tolerance', form)).toMatchObject({ unaccountedTargetOfShortfall: null, bridgeLimits: { absolute: 3, relative: 0.01, overLimit: 'second_review' } });
  });

  it('OEE rules send the three core fields only', () => {
    const form = initialPolicyForm('oee_policy', { plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'availability', overlapAllocation: 'first_out', microStopSeconds: 120 });
    expect(policyCreateBody('oee_policy', form)).toEqual({ plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'availability', overlapAllocation: 'first_out' });
  });

  it('reconciliation deadlines carry the escalation levels over', () => {
    const base = { submitWithinHours: 12, approveWithinHours: 24, resubmitWithinHours: 12, escalations: [{ afterHours: 48, role: 'production_accountant' }], rejectionEscalationCount: 3, rejectionEscalationRole: 'production_accountant' };
    const form = edit(initialPolicyForm('reconciliation_sla', base), { submitWithinHours: '8' });
    expect(policyCreateBody('reconciliation_sla', form)).toEqual({ ...base, submitWithinHours: 8 });
  });

  it('the reject body is the trimmed reason', () => {
    expect(policyRejectBody('  wrong deadline ')).toEqual({ reason: 'wrong deadline' });
  });
});

describe('client checks mirror the create DTOs', () => {
  it('month close: whole working days 1–20, finance not before the quantities close', () => {
    const base = initialPolicyForm('month_close', MONTH_CLOSE);
    expect(policyFormErrors('month_close', base)).toEqual({});
    expect(policyFormErrors('month_close', edit(base, { quantitiesCloseWorkingDay: '0' }))).toHaveProperty('quantitiesCloseWorkingDay');
    expect(policyFormErrors('month_close', edit(base, { quantitiesCloseWorkingDay: '2.5' }))).toHaveProperty('quantitiesCloseWorkingDay');
    expect(policyFormErrors('month_close', edit(base, { quantitiesCloseWorkingDay: '6' }))).toEqual({ financeSignOffWorkingDay: 'Finance signs off on or after the quantities close' });
  });

  it('reconciliation deadlines: hours above 0, approval not before submission', () => {
    const base = initialPolicyForm('reconciliation_sla', { submitWithinHours: 12, approveWithinHours: 24, resubmitWithinHours: 12, escalations: [], rejectionEscalationCount: 3, rejectionEscalationRole: 'production_accountant' });
    expect(policyFormErrors('reconciliation_sla', edit(base, { submitWithinHours: '0' }))).toHaveProperty('submitWithinHours');
    expect(policyFormErrors('reconciliation_sla', edit(base, { approveWithinHours: '6' }))).toEqual({ approveWithinHours: 'Approval is due on or after submission' });
  });

  it('coverage and tolerance percents stay within 0–100; a zero tolerance needs no value', () => {
    const coverage = initialPolicyForm('coverage_gate', { requiredCoverageRatio: 1, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: true });
    expect(policyFormErrors('coverage_gate', edit(coverage, { requiredCoveragePercent: '101' }))).toHaveProperty('requiredCoveragePercent');
    const tolerance = initialPolicyForm('reconciliation_tolerance', TOLERANCE);
    expect(policyFormErrors('reconciliation_tolerance', edit(tolerance, { mode: 'zero', value: '' }))).toEqual({});
    expect(policyFormErrors('reconciliation_tolerance', edit(tolerance, { mode: 'percent', value: '-1' }))).toHaveProperty('value');
    expect(policyFormErrors('reconciliation_tolerance', edit(tolerance, { dayGatePercent: '120' }))).toHaveProperty('dayGatePercent');
  });
});
