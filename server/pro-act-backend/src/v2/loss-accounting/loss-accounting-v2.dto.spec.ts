import { rejectedFields } from '../../../test/support/dto-validation';
import {
  LossAccountingQueryDto,
  LossAccountingVersionDto,
} from './loss-accounting-v2.dto';

const EXT1_UUID = '7b6f4f1e-2c4d-4e3f-9a1b-0c2d3e4f5a6b';

/** `POST /v2/loss-accounting/versions`: no day start (Task 1.5), no grain and no accounting unit (P4 4.2b, F07). */
describe('LossAccountingVersionDto', () => {
  it('a new loss-accounting version carrying dayStart is 400', async () => {
    expect(
      await rejectedFields(LossAccountingVersionDto, {
        dayStart: '00:00',
        effectiveFrom: '2026-12-01T00:00:00+03:30',
      }),
    ).toContain('dayStart');
  });

  it('grain and accountingUnitId on a new version are 400', async () => {
    expect(
      await rejectedFields(LossAccountingVersionDto, {
        grain: 'day',
        accountingUnitId: EXT1_UUID,
        lossBasis: 'declared',
      }),
    ).toEqual(['accountingUnitId', 'grain']);
  });

  it('a declared version with a commissioning backdate is valid', async () => {
    expect(
      await rejectedFields(LossAccountingVersionDto, {
        lossBasis: 'declared',
        effectiveFrom: '2026-12-01T00:00:00+03:30',
        backdateReason: 'commissioning of declared accounting',
      }),
    ).toEqual([]);
  });
});

describe('LossAccountingQueryDto', () => {
  it('takes an operational date; anything else is 400', async () => {
    expect(
      await rejectedFields(LossAccountingQueryDto, { date: '2027-03-01' }),
    ).toEqual([]);
    expect(
      await rejectedFields(LossAccountingQueryDto, { date: '01/03/2027' }),
    ).toEqual(['date']);
  });
});
