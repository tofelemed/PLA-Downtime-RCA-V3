import {
  HDPE_COVERAGE_GATE,
  HDPE_MONTH_CLOSE,
  HDPE_SLA,
} from '../../test/fixtures/policies/hdpe-plant-rules';
import { WORK_REMINDER_DEFAULT } from '../domain/notifications/work-reminder-policy';
import { RCA_POLICY_DEFAULT } from '../domain/rca/rca-policy';
import { checkedBody } from './policy-body-check';

/** The response code of what `work` throws (null when it does not throw). */
function thrownCode(work: () => unknown): string | null {
  try {
    work();
    return null;
  } catch (error: unknown) {
    const response: unknown =
      typeof error === 'object' && error !== null && 'getResponse' in error
        ? (error as { getResponse: () => unknown }).getResponse()
        : null;
    return typeof response === 'object' &&
      response !== null &&
      'code' in response
      ? String(response.code)
      : 'NO_CODE';
  }
}

describe('plant-rule body check (F04)', () => {
  it('a reminders body whose escalation comes before its age is 422 INVALID_POLICY (6.6)', () => {
    expect(
      thrownCode(() =>
        checkedBody('work_reminders', {
          ...WORK_REMINDER_DEFAULT,
          longStopEscalateHours: 1,
        }),
      ), // long stop at 2 h
    ).toBe('INVALID_POLICY');
    expect(
      thrownCode(() =>
        checkedBody('work_reminders', {
          ...WORK_REMINDER_DEFAULT,
          uncodedEscalateHours: 4,
        }),
      ), // uncoded age 4 h: an escalation at the same hour is no second step
    ).toBe('INVALID_POLICY');
    expect(checkedBody('work_reminders', WORK_REMINDER_DEFAULT)).toEqual(
      WORK_REMINDER_DEFAULT,
    );
  });

  it('finance signing off before quantities close is 422 INVALID_POLICY, not 500', () => {
    expect(
      thrownCode(() =>
        checkedBody('month_close', {
          ...HDPE_MONTH_CLOSE,
          financeSignOffWorkingDay: 3,
        }),
      ), // quantities day 4
    ).toBe('INVALID_POLICY');
  });

  it('each parser family refuses as 422: workflow (SLA), engine (coverage gate), RCA', () => {
    expect(
      thrownCode(() =>
        checkedBody('reconciliation_sla', {
          ...HDPE_SLA,
          escalations: [
            { afterHours: 72, role: 'manager_approver' },
            { afterHours: 48, role: 'production_accountant' },
          ],
        }),
      ),
    ).toBe('INVALID_POLICY');
    expect(
      thrownCode(() =>
        checkedBody('coverage_gate', {
          ...HDPE_COVERAGE_GATE,
          requiredCoverageRatio: 1.5,
        }),
      ),
    ).toBe('INVALID_POLICY');
    expect(
      thrownCode(() =>
        checkedBody('rca_policy', { ...RCA_POLICY_DEFAULT, repeatMatch: 'x' }),
      ),
    ).toBe('INVALID_POLICY');
  });

  it('a valid body comes back parsed', () => {
    expect(checkedBody('month_close', HDPE_MONTH_CLOSE)).toEqual(
      HDPE_MONTH_CLOSE,
    );
    expect(
      checkedBody('coverage_gate', HDPE_COVERAGE_GATE).requiredCoverageRatio,
    ).toBe(0.98);
  });
});
