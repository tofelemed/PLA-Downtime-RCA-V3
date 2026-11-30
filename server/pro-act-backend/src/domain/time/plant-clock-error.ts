/** Why the plant clock cannot answer (review focus 4, A17b): it refuses instead of guessing a day start or zone. */
export type PlantClockErrorCode =
  | 'NO_PUBLISHED_CALENDAR'
  | 'PLANT_TIMEZONE_MISSING';

/** A production-day question the plant's settings cannot answer; the HTTP edge maps it to 422 with `code`. */
export class PlantClockError extends Error {
  constructor(
    readonly code: PlantClockErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'PlantClockError';
  }
}
