import { WorkflowPolicyError } from '../close/policy-fields';
import {
  parseWorkReminderPolicy,
  WORK_REMINDER_DEFAULT,
} from './work-reminder-policy';

describe('work_reminders body (decision 26)', () => {
  it('the default is today’s NOTIFY_* timings: 2 d lead, 7 d escalation, uncoded 4 h / 24 h, long stop 2 h / 8 h', () => {
    expect(parseWorkReminderPolicy({ ...WORK_REMINDER_DEFAULT })).toEqual({
      dueLeadDays: 2,
      overdueEscalateDays: 7,
      uncodedAgeHours: 4,
      uncodedEscalateHours: 24,
      longStopHours: 2,
      longStopEscalateHours: 8,
    });
  });

  it('every timing is a positive whole number', () => {
    for (const bad of [0, -1, 1.5, '2', null]) {
      expect(() =>
        parseWorkReminderPolicy({ ...WORK_REMINDER_DEFAULT, dueLeadDays: bad }),
      ).toThrow(WorkflowPolicyError);
    }
    expect(() => parseWorkReminderPolicy(null)).toThrow(WorkflowPolicyError);
    const missing: Record<string, unknown> = { ...WORK_REMINDER_DEFAULT };
    delete missing.longStopHours;
    expect(() => parseWorkReminderPolicy(missing)).toThrow(
      'longStopHours must be an integer >= 1',
    );
  });

  it('an escalation at or before its first reminder is refused', () => {
    expect(() =>
      parseWorkReminderPolicy({
        ...WORK_REMINDER_DEFAULT,
        longStopEscalateHours: 2,
      }),
    ).toThrow(
      'Long stops: the escalation (2 h) must come after the first reminder (2 h)',
    );
    expect(() =>
      parseWorkReminderPolicy({
        ...WORK_REMINDER_DEFAULT,
        uncodedEscalateHours: 3,
      }),
    ).toThrow(WorkflowPolicyError);
    expect(
      parseWorkReminderPolicy({ ...WORK_REMINDER_DEFAULT, longStopHours: 3 })
        .longStopHours,
    ).toBe(3);
  });
});
