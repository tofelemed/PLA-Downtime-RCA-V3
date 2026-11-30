import { UnprocessableEntityException } from '@nestjs/common';
import { assertPlantZone } from './plant-zone';

describe('assertPlantZone (Task 1.4, T13: the plant owns the time zone)', () => {
  it('accepts the plant zone or nothing, refuses another zone', () => {
    expect(() =>
      assertPlantZone('Asia/Tehran', undefined, 'timezone'),
    ).not.toThrow();
    expect(() =>
      assertPlantZone('Asia/Tehran', 'Asia/Tehran', 'timezone'),
    ).not.toThrow();
    expect(() =>
      assertPlantZone('Asia/Tehran', 'Asia/Dubai', 'timezone'),
    ).toThrow(UnprocessableEntityException);
  });

  it('answers 422 TIMEZONE_NOT_PLANT_ZONE naming the field and the plant zone; null counts as nothing', () => {
    expect(() =>
      assertPlantZone('Asia/Tehran', null, 'timezone'),
    ).not.toThrow();
    let refusal: unknown;
    try {
      assertPlantZone(
        'Asia/Tehran',
        'Europe/Berlin',
        'candidateVersion.timezone',
      );
    } catch (error: unknown) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(UnprocessableEntityException);
    expect((refusal as UnprocessableEntityException).getResponse()).toEqual({
      code: 'TIMEZONE_NOT_PLANT_ZONE',
      message:
        'candidateVersion.timezone must be the plant time zone Asia/Tehran',
    });
  });
});
