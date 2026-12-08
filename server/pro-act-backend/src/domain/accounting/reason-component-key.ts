/** Line and totals flag of a declared share whose reason code is not one of the period's plant's codes (D02). */
export const REASON_NOT_PLANT_CODE = 'reason_not_plant_code';

/**
 * Declared mode (D02): the key of one (event, reason) pair in `ReasonComponents` / `notPlantCodes`. Each event
 * classifies with the reason version in force at its own start, so the same reason can charge different
 * components on two events.
 */
export function reasonComponentKey(
  eventId: string,
  reasonCodeId: string,
): string {
  return `${eventId}:${reasonCodeId}`;
}
