import { plainToInstance } from 'class-transformer';
import { rejectedFields } from '../../../test/support/dto-validation';
import { PolicyVersionRejectDto } from './policy-versions-v2.dto';

describe('plant-rule reject DTO', () => {
  it('trims the reason before its length check, so a blank reason is refused', async () => {
    expect(
      await rejectedFields(PolicyVersionRejectDto, { reason: '     ' }),
    ).toEqual(['reason']);
    expect(
      await rejectedFields(PolicyVersionRejectDto, { reason: '  ab  ' }),
    ).toEqual(['reason']);
    expect(
      await rejectedFields(PolicyVersionRejectDto, { reason: ' Not needed ' }),
    ).toEqual([]);
  });

  it('stores the trimmed reason', () => {
    const dto = plainToInstance(PolicyVersionRejectDto, {
      reason: '  Not needed  ',
    });
    expect(dto.reason).toBe('Not needed');
  });
});
