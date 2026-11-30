import { PlantClockError } from '../domain/time/plant-clock-error';
import { asPlantClockUnprocessable } from './plant-clock.service';

/** The HTTP edge of the plant clock (Task 1.3, B-1.3 d): its domain refusals become 422 with their code. */
describe('asPlantClockUnprocessable', () => {
  it('maps an async PlantClockError to 422 with its code and rethrows anything else', async () => {
    await expect(
      asPlantClockUnprocessable(() =>
        Promise.reject(
          new PlantClockError('PLANT_TIMEZONE_MISSING', 'no zone'),
        ),
      ),
    ).rejects.toMatchObject({
      status: 422,
      response: { code: 'PLANT_TIMEZONE_MISSING' },
    });
    await expect(
      asPlantClockUnprocessable(() => Promise.reject(new Error('db down'))),
    ).rejects.toThrow('db down');
  });

  it('maps a PlantClockError thrown synchronously as well, and passes a result through', async () => {
    await expect(
      asPlantClockUnprocessable(() => {
        throw new PlantClockError('NO_PUBLISHED_CALENDAR', 'no calendar');
      }),
    ).rejects.toMatchObject({
      status: 422,
      response: { code: 'NO_PUBLISHED_CALENDAR' },
    });
    await expect(asPlantClockUnprocessable(() => '2026-11-02')).resolves.toBe(
      '2026-11-02',
    );
  });
});
