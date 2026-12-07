import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateTenantDto } from './update-tenant.dto';

async function failedFields(body: Record<string, unknown>): Promise<string[]> {
  const errors = await validate(plainToInstance(UpdateTenantDto, body));
  return errors.map((error) => error.property);
}

describe('tenant update DTO display settings', () => {
  it('accepts every known calendar and digit value', async () => {
    expect(
      await failedFields({ calendarSystem: 'gregorian', digits: 'latin' }),
    ).toEqual([]);
    expect(
      await failedFields({ calendarSystem: 'persian', digits: 'persian' }),
    ).toEqual([]);
  });

  it('refuses unknown calendar and digit values', async () => {
    expect(
      await failedFields({ calendarSystem: 'jalali', digits: 'arabic' }),
    ).toEqual(['calendarSystem', 'digits']);
  });
});
