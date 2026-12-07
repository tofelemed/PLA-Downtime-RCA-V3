import { HDPE_REMINDERS } from '../../../test/fixtures/policies/hdpe-plant-rules';
import { rejectedFields } from '../../../test/support/dto-validation';
import {
  editableWorkReminders,
  WorkReminderPolicyCreateDto,
} from './work-reminder-policies-v2.dto';

describe('work reminders create DTO (6.6, decision 26)', () => {
  it('needs every timing as a whole number of at least 1', async () => {
    expect(await rejectedFields(WorkReminderPolicyCreateDto, {})).toEqual([
      'dueLeadDays',
      'longStopEscalateHours',
      'longStopHours',
      'overdueEscalateDays',
      'uncodedAgeHours',
      'uncodedEscalateHours',
    ]);
    expect(
      await rejectedFields(WorkReminderPolicyCreateDto, { ...HDPE_REMINDERS }),
    ).toEqual([]);
    expect(
      await rejectedFields(WorkReminderPolicyCreateDto, {
        ...HDPE_REMINDERS,
        longStopHours: 0,
        dueLeadDays: 1.5,
      }),
    ).toEqual(['dueLeadDays', 'longStopHours']);
  });

  it('a plant-wide rule: no unit scope; the lookback window is not a plant rule', async () => {
    expect(
      await rejectedFields(WorkReminderPolicyCreateDto, {
        ...HDPE_REMINDERS,
        unitId: '00000000-0000-4000-8000-000000000001',
        lookbackDays: 62,
      }),
    ).toEqual(['lookbackDays', 'unitId']);
  });

  it('the draft body is exactly the six timings', () => {
    const body = Object.assign(
      new WorkReminderPolicyCreateDto(),
      HDPE_REMINDERS,
      { notes: 'pilot', backdateReason: 'commissioning' },
    );
    expect(editableWorkReminders(body)).toEqual(HDPE_REMINDERS);
  });
});
