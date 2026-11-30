import { rejectedFields } from '../../../test/support/dto-validation';
import { LossAccountingVersionDto } from './loss-accounting-v2.dto';

/** `POST /v2/loss-accounting/versions` (Task 1.5, decision 5): the day start is the calendar version's, not the policy's. */
describe('LossAccountingVersionDto', () => {
  it('a new loss-accounting version carrying dayStart is 400', async () => {
    expect(
      await rejectedFields(LossAccountingVersionDto, {
        grain: 'day',
        dayStart: '00:00',
        effectiveFrom: '2026-12-01T00:00:00+03:30',
      }),
    ).toContain('dayStart');
  });

  it('a day-grain version without dayStart is valid', async () => {
    expect(
      await rejectedFields(LossAccountingVersionDto, {
        grain: 'day',
        lossBasis: 'declared',
        effectiveFrom: '2026-12-01T00:00:00+03:30',
        backdateReason: 'commissioning of daily accounting',
      }),
    ).toEqual([]);
  });
});
