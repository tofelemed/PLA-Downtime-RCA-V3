import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTenantDto } from './create-tenant.dto';
import { UpdateTenantDisplaySettingsDto } from './update-tenant-display-settings.dto';
import { UpdateTenantDto } from './update-tenant.dto';
import { rejectedFields } from '../../../test/support/dto-validation';

async function failedFields(
  type: new () => object,
  body: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, body));
  return errors.map((error) => error.property);
}

describe('tenant display settings DTOs', () => {
  it('accepts an empty body and every known value', async () => {
    expect(await failedFields(UpdateTenantDisplaySettingsDto, {})).toEqual([]);
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        calendarSystem: 'gregorian',
        digits: 'latin',
      }),
    ).toEqual([]);
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        calendarSystem: 'persian',
        digits: 'persian',
      }),
    ).toEqual([]);
  });

  it('refuses unknown calendar and digit values', async () => {
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        calendarSystem: 'jalali',
        digits: 'arabic',
      }),
    ).toEqual(['calendarSystem', 'digits']);
  });

  it('applies the same rule on tenant create and update', async () => {
    expect(
      await failedFields(UpdateTenantDto, { calendarSystem: 'jalali' }),
    ).toEqual(['calendarSystem']);
    expect(
      await failedFields(CreateTenantDto, {
        code: 'T1',
        name: 'Plant 1',
        organizationId: '6f1c1b1e-8f43-4c1a-9d55-0d3c6b1f2a10',
        weekStart: 'saturday',
        weekendDays: [4, 5],
        digits: 'jalali',
      }),
    ).toEqual(['digits']);
  });

  it('v1 create needs weekStart and weekendDays like v2 (Task 1.6, controller ruling 29 Nov): 400 without them', async () => {
    const plant = {
      code: 'T1',
      name: 'Plant 1',
      organizationId: '6f1c1b1e-8f43-4c1a-9d55-0d3c6b1f2a10',
    };
    expect(await rejectedFields(CreateTenantDto, plant)).toEqual([
      'weekStart',
      'weekendDays',
    ]);
    expect(
      await rejectedFields(CreateTenantDto, {
        ...plant,
        weekStart: 'saturday',
      }),
    ).toEqual(['weekendDays']);
    expect(
      await rejectedFields(CreateTenantDto, {
        ...plant,
        weekStart: 'saturday',
        weekendDays: [4, 5],
      }),
    ).toEqual([]);
  });

  it('display settings take weekend days: distinct ISO weekdays leaving a working day', async () => {
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        weekendDays: [4, 5],
      }),
    ).toEqual([]);
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, { weekendDays: [] }),
    ).toEqual([]);
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        weekendDays: [5, 5],
      }),
    ).toEqual(['weekendDays']);
    expect(
      await failedFields(UpdateTenantDisplaySettingsDto, {
        weekendDays: [1, 2, 3, 4, 5, 6, 7],
      }),
    ).toEqual(['weekendDays']);
  });
});
