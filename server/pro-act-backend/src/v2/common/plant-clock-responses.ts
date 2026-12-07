import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

/**
 * The 422s of a route that reads the plant clock (Tasks 1.3–1.7): a plant without a time zone is
 * PLANT_TIMEZONE_MISSING; where a production day must be named (day windows, month ends, `current`, look-back
 * windows) a plant without a published site calendar is NO_PUBLISHED_CALENDAR. Nothing falls back to UTC or
 * 00:00. Applied to a controller, it lists them on every route.
 */
export function ApiPlantClockResponses(): ClassDecorator & MethodDecorator {
  return applyDecorators(
    ApiResponse({
      status: 422,
      description:
        'PLANT_TIMEZONE_MISSING: the plant has no time zone. NO_PUBLISHED_CALENDAR: the plant has no ' +
        'published site calendar, so no production day can be named. Other 422 codes are listed in the ' +
        'route description.',
    }),
  );
}
