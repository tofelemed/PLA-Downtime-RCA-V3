import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { plantPolicy } from '../../src/policies/plant-policy-kinds';
import { ToleranceCreateDto } from '../../src/v2/plant-policies/engine-policies-v2.dto';
import { WorkReminderPolicyCreateDto } from '../../src/v2/plant-policies/work-reminder-policies-v2.dto';
import {
  CoverageGatePolicyCreateDto,
  MonthClosePolicyCreateDto,
  ReconciliationSlaPolicyCreateDto,
} from '../../src/v2/plant-policies/workflow-policies-v2.dto';
import {
  needsSignOff,
  PLANT_RULE_SIGN_OFFS,
  signOffBody,
  SIGN_OFF_NOTE,
} from './step-plant-rules';

const DTOS: Record<string, new () => object> = {
  month_close: MonthClosePolicyCreateDto,
  reconciliation_sla: ReconciliationSlaPolicyCreateDto,
  coverage_gate: CoverageGatePolicyCreateDto,
  reconciliation_tolerance: ToleranceCreateDto,
  work_reminders: WorkReminderPolicyCreateDto,
};

const version = (signedOff: boolean, body: Record<string, unknown> = {}) => ({
  id: 'v1',
  signedOff,
  body,
});

describe('Marun plant rules signed off (final wave 2, go-live gate)', () => {
  it('signs off the five plant rules a migration or first-use seed put in force, Work reminders among them', () => {
    expect(PLANT_RULE_SIGN_OFFS.map((rule) => rule.kind)).toEqual([
      'month_close',
      'reconciliation_sla',
      'coverage_gate',
      'reconciliation_tolerance',
      'work_reminders',
    ]);
  });

  it('a rule needs a sign-off while no version is in force or the one in force was approved by no person', () => {
    expect(needsSignOff({ inForce: null })).toBe(true);
    expect(needsSignOff({ inForce: version(false) })).toBe(true);
    expect(needsSignOff({ inForce: version(true) })).toBe(false);
  });

  it.each(PLANT_RULE_SIGN_OFFS.map((rule) => [rule.kind, rule] as const))(
    'the %s draft carries the values in force and passes its create DTO (whitelist, forbidNonWhitelisted)',
    (kind, rule) => {
      const template = { ...plantPolicy(kind).template() };
      const body = signOffBody(rule, { inForce: version(false, template) });
      expect(body).toMatchObject({ notes: SIGN_OFF_NOTE });
      const errors = validateSync(plainToInstance(DTOS[kind], body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((e) => e.property)).toEqual([]);
    },
  );

  it('with no version in force the draft takes the kind template', () => {
    const rule = PLANT_RULE_SIGN_OFFS.find((r) => r.kind === 'work_reminders');
    const template = plantPolicy('work_reminders').template();
    expect(signOffBody(rule!, { inForce: null })).toEqual({
      ...template,
      notes: SIGN_OFF_NOTE,
    });
  });

  it('the note passes the owner guard (no "demo")', () => {
    expect(SIGN_OFF_NOTE).not.toMatch(/demo/i);
  });
});
