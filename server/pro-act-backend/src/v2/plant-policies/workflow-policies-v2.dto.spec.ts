import {
  HDPE_COVERAGE_GATE,
  HDPE_MONTH_CLOSE,
  HDPE_SLA,
} from '../../../test/fixtures/policies/hdpe-plant-rules';
import { rejectedFields } from '../../../test/support/dto-validation';
import {
  PolicyCurrentQueryDto,
  PolicyVersionRejectDto,
} from './policy-versions-v2.dto';
import {
  CoverageGatePolicyCreateDto,
  MonthClosePolicyCreateDto,
  ReconciliationSlaPolicyCreateDto,
} from './workflow-policies-v2.dto';

describe('plant-rule create DTOs (C01)', () => {
  it('a month-close draft needs every editable field; finance before quantities is refused by the parser, not the DTO', async () => {
    expect(await rejectedFields(MonthClosePolicyCreateDto, {})).toEqual(
      expect.arrayContaining([
        'quantitiesCloseWorkingDay',
        'financeSignOffWorkingDay',
        'materiality',
      ]),
    );
    expect(
      await rejectedFields(MonthClosePolicyCreateDto, HDPE_MONTH_CLOSE),
    ).toEqual([]);
    expect(
      await rejectedFields(MonthClosePolicyCreateDto, {
        ...HDPE_MONTH_CLOSE,
        weekendDays: [4, 5],
      }),
    ).toEqual(['weekendDays']); // owned by Plant settings (P1)
    expect(
      await rejectedFields(MonthClosePolicyCreateDto, {
        ...HDPE_MONTH_CLOSE,
        financeSignOffWorkingDay: 3,
      }),
    ).toEqual([]);
  });

  it('month close: working days 1–20, a reviewer role, thresholds ≥ 0, no unit scope', async () => {
    expect(
      await rejectedFields(MonthClosePolicyCreateDto, {
        ...HDPE_MONTH_CLOSE,
        quantitiesCloseWorkingDay: 0,
        financeSignOffWorkingDay: 21,
        materiality: {
          enabled: true,
          thresholds: { t: -1 },
          reviewerRoles: [],
        },
      }),
    ).toEqual([
      'financeSignOffWorkingDay',
      'materiality.reviewerRoles',
      'materiality.thresholds',
      'quantitiesCloseWorkingDay',
    ]);
    expect(
      await rejectedFields(MonthClosePolicyCreateDto, {
        ...HDPE_MONTH_CLOSE,
        unitId: '7f0c1f9e-0b5f-4a43-9d64-2f6a3e5f0c11',
      }),
    ).toEqual(['unitId']);
  });

  it('reconciliation deadlines: every field, 1–5 escalation steps', async () => {
    expect(
      await rejectedFields(ReconciliationSlaPolicyCreateDto, HDPE_SLA),
    ).toEqual([]);
    expect(
      await rejectedFields(ReconciliationSlaPolicyCreateDto, {
        ...HDPE_SLA,
        escalations: [],
        submitWithinHours: 0,
      }),
    ).toEqual(['escalations', 'submitWithinHours']);
    expect(
      await rejectedFields(ReconciliationSlaPolicyCreateDto, {
        ...HDPE_SLA,
        escalations: [{ afterHours: 48 }],
      }),
    ).toEqual(['escalations.0.role']);
  });

  it('coverage gate: a ratio in [0, 1], a unit optional', async () => {
    expect(
      await rejectedFields(CoverageGatePolicyCreateDto, HDPE_COVERAGE_GATE),
    ).toEqual([]);
    expect(
      await rejectedFields(CoverageGatePolicyCreateDto, {
        ...HDPE_COVERAGE_GATE,
        requiredCoverageRatio: 1.2,
        unitId: 'extruder1',
      }),
    ).toEqual(['requiredCoverageRatio', 'unitId']);
  });

  it('reads name a plant-rule kind; a rejection needs a reason of 3–500 characters', async () => {
    expect(
      await rejectedFields(PolicyCurrentQueryDto, { kind: 'month_close' }),
    ).toEqual([]);
    expect(
      await rejectedFields(PolicyCurrentQueryDto, { kind: 'loss_accounting' }),
    ).toEqual(['kind']);
    expect(
      await rejectedFields(PolicyVersionRejectDto, { reason: 'no' }),
    ).toEqual(['reason']);
    expect(
      await rejectedFields(PolicyVersionRejectDto, {
        reason: 'Finance needs day 5',
      }),
    ).toEqual([]);
  });
});
