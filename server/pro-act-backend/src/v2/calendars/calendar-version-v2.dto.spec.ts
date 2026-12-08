import { rejectedFields } from '../../../test/support/dto-validation';
import {
  CalendarDefinitionDto,
  CalendarVersionCreateDto,
  CalendarVersionPatchDto,
} from './calendar-version-v2.dto';

const SHIFTS = [{ name: 'D', startLocal: '06:00', endLocal: '18:00' }];

/** P8 8.2c (P1 C09): a calendar version is always in the plant zone, so no write names a zone. */
describe('calendar version DTOs take no zone', () => {
  it('create, patch and an inline candidate refuse `timezone` as an undeclared field', async () => {
    const create = { shiftTemplates: SHIFTS, effectiveFrom: '2027-06-01' };
    expect(await rejectedFields(CalendarVersionCreateDto, create)).toEqual([]);
    expect(
      await rejectedFields(CalendarVersionCreateDto, {
        ...create,
        timezone: 'Asia/Tehran',
      }),
    ).toEqual(['timezone']);
    expect(
      await rejectedFields(CalendarVersionPatchDto, {
        timezone: 'Asia/Tehran',
      }),
    ).toEqual(['timezone']);
    expect(
      await rejectedFields(CalendarDefinitionDto, {
        shiftTemplates: SHIFTS,
        timezone: 'Asia/Tehran',
      }),
    ).toEqual(['timezone']);
  });
});
